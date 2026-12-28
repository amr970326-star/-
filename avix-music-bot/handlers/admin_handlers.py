"""AVIX MUSIC — Protected Admin Control Panel.

Strictly guarded by Telegram numeric User IDs (ADMIN_IDS env var or DB admins table).
"""

from __future__ import annotations

from telegram import Update
from telegram.ext import ContextTypes

from config import Config
from database import Database
from i18n import t
from keyboards import admin_keyboard


def _is_authorized(update: Update, db: Database, config: Config) -> bool:
    user = update.effective_user
    if not user:
        return False
    return db.is_admin(user.id, config.admin_ids)


async def admin_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config: Config = context.bot_data["config"]
    db: Database = context.bot_data["db"]
    user = update.effective_user
    lang = db.get_user_language(user.id, config.default_language) if user else config.default_language

    if not _is_authorized(update, db, config):
        await update.effective_message.reply_text(t(lang, "admin_only"))
        return

    args = context.args or []
    # Optional quick subcommands: /admin ban <id>, /admin unban <id>, /admin setname <name>, /admin setwelcome <text>
    if args:
        sub = args[0].lower()
        if sub == "ban" and len(args) >= 2 and args[1].isdigit():
            target_id = int(args[1])
            reason = " ".join(args[2:]) or "Admin action"
            ok = db.set_user_ban(target_id, True, reason)
            await update.effective_message.reply_text("تم حظر المستخدم." if ok else "المستخدم غير موجود.")
            return
        if sub == "unban" and len(args) >= 2 and args[1].isdigit():
            target_id = int(args[1])
            ok = db.set_user_ban(target_id, False)
            await update.effective_message.reply_text("تم فك الحظر." if ok else "المستخدم غير موجود.")
            return
        if sub == "addadmin" and len(args) >= 2 and args[1].isdigit():
            target_id = int(args[1])
            db.add_admin(target_id, role="admin", added_by=user.id if user else None)
            await update.effective_message.reply_text(f"تمت إضافة المدير {target_id}.")
            return
        if sub == "setname" and len(args) >= 2:
            new_name = " ".join(args[1:])[:64]
            db.set_setting("bot_display_name", new_name)
            try:
                await context.bot.set_my_name(name=new_name)
                await update.effective_message.reply_text(f"تم تحديث اسم البوت إلى: {new_name}")
            except Exception as exc:
                db.log_event("ERROR", "admin.setname", str(exc), user_id=user.id if user else None)
                await update.effective_message.reply_text("تم حفظ الاسم داخلياً وتعذر تحديثه في Telegram API.")
            return
        if sub == "setdesc" and len(args) >= 2:
            desc = " ".join(args[1:])[:512]
            db.set_setting("bot_description", desc)
            try:
                await context.bot.set_my_description(description=desc)
                await update.effective_message.reply_text("تم تحديث وصف البوت.")
            except Exception as exc:
                db.log_event("ERROR", "admin.setdesc", str(exc), user_id=user.id if user else None)
                await update.effective_message.reply_text("تم حفظ الوصف داخلياً وتعذر تحديثه في Telegram API.")
            return
        if sub == "setwelcome" and len(args) >= 2:
            welcome = " ".join(args[1:])[:1000]
            key = "welcome_message_ar" if lang == "ar" else "welcome_message_en"
            db.set_setting(key, welcome)
            await update.effective_message.reply_text("تم تحديث رسالة الترحيب.")
            return

    stats = db.get_stats()
    text = (
        f"لوحة تحكم مدير AVIX MUSIC\n\n"
        f"المستخدمون: {stats['users']} (محظور: {stats['banned_users']})\n"
        f"المجموعات: {stats['groups']}\n"
        f"عمليات البحث: {stats['searches']}\n"
        f"مرات التشغيل: {stats['plays']}\n"
        f"قوائم التشغيل: {stats['playlists']}\n"
        f"المكتبة المرخصة: {stats['library_tracks']}\n"
        f"الأخطاء المسجلة: {stats['errors']}"
    )
    await update.effective_message.reply_text(text, reply_markup=admin_keyboard(lang))


async def admin_callback_handler(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if not query or not query.data:
        return
    config: Config = context.bot_data["config"]
    db: Database = context.bot_data["db"]
    user = update.effective_user
    lang = db.get_user_language(user.id, config.default_language) if user else config.default_language

    if not _is_authorized(update, db, config):
        await query.answer(t(lang, "admin_only"), show_alert=True)
        return
    await query.answer()

    action = query.data
    if action in {"admin:home", "admin:stats"}:
        stats = db.get_stats()
        await query.message.reply_text(
            f"إحصائيات AVIX MUSIC\n"
            f"المستخدمون: {stats['users']}\n"
            f"المجموعات: {stats['groups']}\n"
            f"عمليات البحث: {stats['searches']}\n"
            f"مرات التشغيل: {stats['plays']}\n"
            f"المفضلة: {stats['favorites']}\n"
            f"الأخطاء: {stats['errors']}",
            reply_markup=admin_keyboard(lang),
        )
    elif action == "admin:users":
        users = db.list_users(limit=15)
        lines = ["أحدث المستخدمين:\n"]
        for u in users:
            flag = "محظور" if u["is_banned"] else "نشط"
            lines.append(f"• {u['user_id']} | @{u['username'] or '-'} | {flag}")
        lines.append("\nاستخدم: /admin ban <ID> أو /admin unban <ID>")
        await query.message.reply_text("\n".join(lines), reply_markup=admin_keyboard(lang))
    elif action == "admin:sources":
        s = db.get_all_settings()
        lines = [
            "مصادر الموسيقى الرسمية:",
            f"• iTunes: {s.get('source_itunes_enabled', 'true')}",
            f"• Deezer: {s.get('source_deezer_enabled', 'true')}",
            f"• Jamendo: {s.get('source_jamendo_enabled', 'true')}",
            f"• Local Library: {s.get('source_library_enabled', 'true')}",
        ]
        await query.message.reply_text("\n".join(lines), reply_markup=admin_keyboard(lang))
    elif action == "admin:identity":
        s = db.get_all_settings()
        await query.message.reply_text(
            f"هوية البوت:\n"
            f"الاسم: {s.get('bot_display_name', 'AVIX MUSIC')}\n"
            f"العبارة: {s.get('bot_tagline', 'ONE WORLD. ENDLESS POSSIBILITIES.')}\n"
            f"الوصف: {s.get('bot_description', '')}\n\n"
            f"لتحديث الهوية:\n"
            f"/admin setname <الاسم>\n"
            f"/admin setdesc <الوصف>\n"
            f"/admin setwelcome <الترحيب>",
            reply_markup=admin_keyboard(lang),
        )
    elif action == "admin:botfather":
        await query.message.reply_text(t(lang, "botfather_note"), reply_markup=admin_keyboard(lang))
    elif action == "admin:logs":
        logs = db.list_logs(limit=10)
        if not logs:
            await query.message.reply_text("لا توجد أحداث مسجلة.", reply_markup=admin_keyboard(lang))
            return
        lines = [f"[{l['level']}] {l['module']}: {l['message'][:90]}" for l in logs]
        await query.message.reply_text("\n".join(lines), reply_markup=admin_keyboard(lang))
