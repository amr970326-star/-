"""AVIX MUSIC — Group administration & DJ permissions."""

from __future__ import annotations

from telegram import Update
from telegram.ext import ContextTypes

from config import Config
from database import Database
from services.voice_chat import VoiceChatBridge


async def voice_status_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    vc: VoiceChatBridge = context.bot_data["voice_chat"]
    status = vc.check_status()
    lines = [
        "حالة المحادثة الصوتية / Voice Chat Status:",
        f"• Available: {'Yes' if status.available else 'No'}",
        f"• FFmpeg: {'Installed' if status.ffmpeg_installed else 'Missing'}",
        f"• PyTgCalls: {'Installed' if status.pytgcalls_installed else 'Missing'}",
        f"• Assistant Credentials: {'Configured' if status.credentials_configured else 'Missing'}",
        f"\n{status.message}",
    ]
    await update.effective_message.reply_text("\n".join(lines))


async def set_dj_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config: Config = context.bot_data["config"]
    db: Database = context.bot_data["db"]
    chat = update.effective_chat
    user = update.effective_user
    if not chat or not user or chat.type not in {"group", "supergroup"}:
        return
    if not db.is_admin(user.id, config.admin_ids):
        return
    ids = [int(a) for a in (context.args or []) if a.isdigit()]
    db.upsert_group(chat.id, chat.title or "")
    db.set_group_djs(chat.id, ids)
    await update.effective_message.reply_text(
        f"تم تحديث قائمة DJ للمجموعة ({len(ids)} مستخدمين)."
        if ids
        else "أصبح التحكم متاحاً لجميع الأعضاء."
    )
