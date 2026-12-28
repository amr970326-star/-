"""AVIX MUSIC — User commands & inline keyboard callbacks."""

from __future__ import annotations

import logging
from typing import Dict, List

from telegram import Update
from telegram.constants import ParseMode
from telegram.ext import ContextTypes

from config import Config
from database import Database
from i18n import t
from keyboards import (
    library_categories_keyboard,
    main_menu_keyboard,
    official_link_keyboard,
    player_controls_keyboard,
    queue_keyboard,
    search_results_keyboard,
    settings_keyboard,
)
from services.card_renderer import format_now_playing_caption, render_now_playing_card
from services.music_search import MusicSearchService, Track, format_duration
from services.player import PlaybackManager
from services.url_parser import extract_first_url, parse_music_url
from services.voice_chat import VoiceChatBridge

logger = logging.getLogger(__name__)


def _ensure_user(update: Update, db: Database, config: Config) -> tuple[int, str, bool]:
    user = update.effective_user
    if not user:
        return 0, config.default_language, False
    row = db.upsert_user(
        user_id=user.id,
        username=user.username or "",
        full_name=user.full_name or "",
        default_language=config.default_language,
    )
    if update.effective_chat and update.effective_chat.type in {"group", "supergroup"}:
        db.upsert_group(update.effective_chat.id, update.effective_chat.title or "")
    return user.id, row.get("language", config.default_language), bool(row.get("is_banned"))


def _can_control_group(update: Update, db: Database, config: Config) -> bool:
    chat = update.effective_chat
    user = update.effective_user
    if not chat or not user:
        return False
    if chat.type == "private":
        return True
    if db.is_admin(user.id, config.admin_ids):
        return True
    allowed_djs = db.get_group_djs(chat.id)
    if not allowed_djs:
        return True
    return user.id in allowed_djs


def _services(context: ContextTypes.DEFAULT_TYPE):
    bot_data = context.bot_data
    return (
        bot_data["config"],
        bot_data["db"],
        bot_data["search"],
        bot_data["player"],
        bot_data["voice_chat"],
    )


async def send_now_playing_card(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE,
    chat_id: int,
    lang: str,
    user_id: int,
) -> None:
    config, db, _search, player, _voice = _services(context)
    state = player.get(chat_id)
    if not state.current:
        target = update.effective_message
        if target:
            await target.reply_text(t(lang, "queue_empty"), reply_markup=main_menu_keyboard(lang))
        return

    track = state.current
    bot_name = db.get_setting("bot_display_name", "AVIX MUSIC")
    caption = format_now_playing_caption(
        title=track.title,
        artist=track.artist,
        elapsed=state.elapsed_seconds(),
        duration=track.duration,
        source=track.source,
        status=state.status_label(),
        bot_name=bot_name,
    )
    fav_ids = {f["track_id"] for f in db.list_favorites(user_id)}
    markup = player_controls_keyboard(
        state=state,
        lang=lang,
        source_url=track.source_url,
        is_favorite=track.track_id in fav_ids,
    )

    card_png = render_now_playing_card(
        title=track.title,
        artist=track.artist,
        elapsed=state.elapsed_seconds(),
        duration=track.duration,
        source=track.source,
        status=state.status_label(),
        bot_name=bot_name,
        fixed_image_path=config.card_image_path,
    )

    chat = update.effective_chat
    if not chat:
        return

    if card_png is not None:
        sent = await context.bot.send_photo(
            chat_id=chat.id,
            photo=card_png,
            caption=caption,
            parse_mode=ParseMode.MARKDOWN,
            reply_markup=markup,
        )
        state.last_message_id = sent.message_id
    else:
        sent = await context.bot.send_message(
            chat_id=chat.id,
            text=caption,
            parse_mode=ParseMode.MARKDOWN,
            reply_markup=markup,
        )
        state.last_message_id = sent.message_id

    if track.audio_url and track.audio_url.startswith(("http://", "https://")):
        try:
            await context.bot.send_audio(
                chat_id=chat.id,
                audio=track.audio_url,
                title=track.title,
                performer=track.artist,
                duration=track.duration or None,
                caption=f"{track.license}" if track.license else None,
            )
        except Exception as exc:
            db.log_event("WARNING", "send_audio", str(exc), user_id=user_id, chat_id=chat.id)


async def start_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, *_ = _services(context)
    user_id, lang, banned = _ensure_user(update, db, config)
    if banned:
        await update.effective_message.reply_text(t(lang, "banned"))
        return
    welcome_key = "welcome_message_ar" if lang == "ar" else "welcome_message_en"
    welcome = db.get_setting(welcome_key, t(lang, "welcome_default"))
    is_admin = db.is_admin(user_id, config.admin_ids)
    await update.effective_message.reply_text(
        welcome,
        reply_markup=main_menu_keyboard(lang, is_admin=is_admin),
    )


async def help_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, *_ = _services(context)
    _user_id, lang, banned = _ensure_user(update, db, config)
    if banned:
        return
    await update.effective_message.reply_text(
        t(lang, "help_text"),
        reply_markup=main_menu_keyboard(lang),
    )


async def about_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, *_ = _services(context)
    _user_id, lang, banned = _ensure_user(update, db, config)
    if banned:
        return
    await update.effective_message.reply_text(
        t(lang, "about_text"),
        reply_markup=main_menu_keyboard(lang),
    )


async def search_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, search_service, *_ = _services(context)
    user_id, lang, banned = _ensure_user(update, db, config)
    if banned:
        await update.effective_message.reply_text(t(lang, "banned"))
        return
    query = " ".join(context.args or []).strip()
    if not query:
        context.user_data["awaiting"] = "search"
        await update.effective_message.reply_text(t(lang, "prompt_search"))
        return
    await _run_text_search(update, context, query, user_id, lang, search_service, db)


async def _run_text_search(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE,
    query: str,
    user_id: int,
    lang: str,
    search_service: MusicSearchService,
    db: Database,
) -> None:
    tracks = await search_service.search(query, limit=6)
    db.log_search(
        user_id=user_id,
        chat_id=update.effective_chat.id if update.effective_chat else None,
        query=query,
        search_type="text",
        source="multi",
        results_count=len(tracks),
    )
    if not tracks:
        await update.effective_message.reply_text(t(lang, "no_results"))
        return

    context.chat_data["last_results"] = [tr.to_dict() for tr in tracks]
    lines = [f"نتائج البحث عن: {query}\n" if lang == "ar" else f"Search results for: {query}\n"]
    for i, tr in enumerate(tracks, start=1):
        lines.append(f"{i}. {tr.title} — {tr.artist} ({format_duration(tr.duration)}) [{tr.source}]")
    await update.effective_message.reply_text(
        "\n".join(lines),
        reply_markup=search_results_keyboard(tracks, lang),
    )


async def play_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, search_service, player, voice_chat = _services(context)
    user_id, lang, banned = _ensure_user(update, db, config)
    if banned:
        await update.effective_message.reply_text(t(lang, "banned"))
        return
    if not _can_control_group(update, db, config):
        await update.effective_message.reply_text(t(lang, "dj_only"))
        return

    query = " ".join(context.args or []).strip()
    chat_id = update.effective_chat.id
    if not query:
        state = player.get(chat_id)
        if state.current:
            await send_now_playing_card(update, context, chat_id, lang, user_id)
        else:
            await update.effective_message.reply_text(t(lang, "prompt_search"))
        return

    url = extract_first_url(query)
    if url:
        await _handle_music_url(update, context, url, user_id, lang, db, search_service, player)
        return

    tracks = await search_service.search(query, limit=3)
    db.log_search(user_id, chat_id, query, "play", "multi", len(tracks))
    if not tracks:
        await update.effective_message.reply_text(t(lang, "no_results"))
        return

    selected = tracks[0]
    state = player.get(chat_id)
    if state.current and state.is_playing and not state.is_paused:
        pos = player.enqueue(chat_id, selected)
        await update.effective_message.reply_text(
            f"أضيفت لقائمة الانتظار (#{pos}): {selected.title} — {selected.artist}"
            if lang == "ar"
            else f"Added to queue (#{pos}): {selected.title} — {selected.artist}",
            reply_markup=queue_keyboard(pos, lang),
        )
        return

    player.play_now(chat_id, selected)
    db.log_play(user_id, chat_id, selected.to_dict())
    await send_now_playing_card(update, context, chat_id, lang, user_id)
    if update.effective_chat.type in {"group", "supergroup"} and selected.audio_url:
        vc_ok, vc_msg = await voice_chat.start_stream(chat_id, selected.audio_url)
        if not vc_ok:
            await update.effective_message.reply_text(f"ملاحظة المحادثة الصوتية: {vc_msg}")


async def _handle_music_url(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE,
    raw_url: str,
    user_id: int,
    lang: str,
    db: Database,
    search_service: MusicSearchService,
    player: PlaybackManager,
) -> None:
    parsed = parse_music_url(raw_url)
    db.log_search(user_id, update.effective_chat.id if update.effective_chat else None, raw_url, "url", parsed.platform, 1 if parsed.valid else 0)
    if not parsed.valid:
        await update.effective_message.reply_text(t(lang, "invalid_url"))
        return

    if parsed.platform == "Deezer" and parsed.item_type == "track" and parsed.item_id.isdigit():
        track = await search_service.resolve_deezer_track(parsed.item_id)
        if track:
            chat_id = update.effective_chat.id
            player.play_now(chat_id, track)
            db.log_play(user_id, chat_id, track.to_dict())
            await send_now_playing_card(update, context, chat_id, lang, user_id)
            return

    message = (
        f"المنصة: {parsed.platform}\n"
        f"النوع: {parsed.item_type}\n"
        f"الرابط تم التحقق منه بنجاح.\n\n"
        f"{t(lang, 'unsupported_stream')}"
        if lang == "ar"
        else f"Platform: {parsed.platform}\n"
        f"Type: {parsed.item_type}\n"
        f"URL verified successfully.\n\n"
        f"{t(lang, 'unsupported_stream')}"
    )
    await update.effective_message.reply_text(
        message,
        reply_markup=official_link_keyboard(parsed.url, lang),
    )


async def pause_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, _s, player, _vc = _services(context)
    user_id, lang, banned = _ensure_user(update, db, config)
    if banned or not _can_control_group(update, db, config):
        return
    player.pause(update.effective_chat.id)
    await send_now_playing_card(update, context, update.effective_chat.id, lang, user_id)


async def resume_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, _s, player, _vc = _services(context)
    user_id, lang, banned = _ensure_user(update, db, config)
    if banned or not _can_control_group(update, db, config):
        return
    player.resume(update.effective_chat.id)
    await send_now_playing_card(update, context, update.effective_chat.id, lang, user_id)


async def skip_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, _s, player, _vc = _services(context)
    user_id, lang, banned = _ensure_user(update, db, config)
    if banned or not _can_control_group(update, db, config):
        return
    next_track = player.skip(update.effective_chat.id)
    if next_track:
        db.log_play(user_id, update.effective_chat.id, next_track.to_dict())
    await send_now_playing_card(update, context, update.effective_chat.id, lang, user_id)


async def previous_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, _s, player, _vc = _services(context)
    user_id, lang, banned = _ensure_user(update, db, config)
    if banned or not _can_control_group(update, db, config):
        return
    prev = player.previous(update.effective_chat.id)
    if prev:
        db.log_play(user_id, update.effective_chat.id, prev.to_dict())
    await send_now_playing_card(update, context, update.effective_chat.id, lang, user_id)


async def stop_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, _s, player, _vc = _services(context)
    _user_id, lang, banned = _ensure_user(update, db, config)
    if banned or not _can_control_group(update, db, config):
        return
    player.stop(update.effective_chat.id)
    await update.effective_message.reply_text(
        "تم إيقاف التشغيل." if lang == "ar" else "Playback stopped.",
        reply_markup=main_menu_keyboard(lang),
    )


async def queue_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, _s, player, _vc = _services(context)
    _user_id, lang, banned = _ensure_user(update, db, config)
    if banned:
        return
    state = player.get(update.effective_chat.id)
    if not state.current and not state.queue:
        await update.effective_message.reply_text(t(lang, "queue_empty"), reply_markup=main_menu_keyboard(lang))
        return
    lines = []
    if state.current:
        lines.append(f"▶ {state.current.title} — {state.current.artist} ({format_duration(state.current.duration)})")
    for idx, tr in enumerate(state.queue[:15], start=1):
        lines.append(f"{idx}. {tr.title} — {tr.artist} ({format_duration(tr.duration)})")
    await update.effective_message.reply_text("\n".join(lines), reply_markup=queue_keyboard(len(state.queue), lang))


async def favorites_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, *_ = _services(context)
    user_id, lang, banned = _ensure_user(update, db, config)
    if banned:
        return
    favs = db.list_favorites(user_id)
    if not favs:
        await update.effective_message.reply_text(t(lang, "fav_empty"), reply_markup=main_menu_keyboard(lang))
        return
    lines = ["المفضلة:\n" if lang == "ar" else "Favorites:\n"]
    for idx, f in enumerate(favs[:20], start=1):
        lines.append(f"{idx}. {f['title']} — {f['artist']} ({format_duration(int(f['duration']))})")
    await update.effective_message.reply_text("\n".join(lines), reply_markup=main_menu_keyboard(lang))


async def settings_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, *_ = _services(context)
    _user_id, lang, banned = _ensure_user(update, db, config)
    if banned:
        return
    await update.effective_message.reply_text(
        "إعدادات AVIX MUSIC — اختر اللغة:" if lang == "ar" else "AVIX MUSIC Settings — Choose language:",
        reply_markup=settings_keyboard(lang),
    )


async def text_message_handler(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    config, db, search_service, player, _vc = _services(context)
    user_id, lang, banned = _ensure_user(update, db, config)
    if banned or not update.effective_message or not update.effective_message.text:
        return
    text = update.effective_message.text.strip()
    if text.startswith("/"):
        return

    url = extract_first_url(text)
    if url:
        await _handle_music_url(update, context, url, user_id, lang, db, search_service, player)
        context.user_data["awaiting"] = None
        return

    if update.effective_chat.type == "private" or context.user_data.get("awaiting") == "search":
        context.user_data["awaiting"] = None
        await _run_text_search(update, context, text, user_id, lang, search_service, db)


async def user_callback_handler(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if not query or not query.data:
        return
    await query.answer()

    config, db, search_service, player, _vc = _services(context)
    user_id, lang, banned = _ensure_user(update, db, config)
    if banned:
        await query.message.reply_text(t(lang, "banned"))
        return

    data = query.data
    chat_id = update.effective_chat.id

    if data == "menu:home":
        welcome_key = "welcome_message_ar" if lang == "ar" else "welcome_message_en"
        await query.message.reply_text(
            db.get_setting(welcome_key, t(lang, "welcome_default")),
            reply_markup=main_menu_keyboard(lang, is_admin=db.is_admin(user_id, config.admin_ids)),
        )
    elif data == "menu:search":
        context.user_data["awaiting"] = "search"
        await query.message.reply_text(t(lang, "prompt_search"))
    elif data == "menu:url":
        context.user_data["awaiting"] = "url"
        await query.message.reply_text(t(lang, "prompt_url"))
    elif data == "menu:library":
        cats = db.list_library_categories()
        await query.message.reply_text(
            "مكتبة الموسيقى المرخصة — اختر التصنيف:" if lang == "ar" else "Licensed Library — Select category:",
            reply_markup=library_categories_keyboard(cats, lang),
        )
    elif data.startswith("lib_cat:"):
        cat = data.split(":", 1)[1]
        tracks = search_service.search_library(category=cat)
        context.chat_data["last_results"] = [tr.to_dict() for tr in tracks]
        if not tracks:
            await query.message.reply_text(t(lang, "no_results"))
        else:
            lines = [f"{i}. {tr.title} — {tr.artist} ({format_duration(tr.duration)})" for i, tr in enumerate(tracks, 1)]
            await query.message.reply_text("\n".join(lines), reply_markup=search_results_keyboard(tracks, lang))
    elif data == "menu:playlists":
        pls = db.list_playlists(owner_id=user_id)
        if not pls:
            await query.message.reply_text(
                "لا توجد قوائم تشغيل بعد." if lang == "ar" else "No playlists created yet.",
                reply_markup=main_menu_keyboard(lang),
            )
        else:
            lines = [f"• {p['name']} ({p['track_count']} tracks)" for p in pls]
            await query.message.reply_text("\n".join(lines), reply_markup=main_menu_keyboard(lang))
    elif data == "menu:favorites":
        await favorites_command(update, context)
    elif data == "menu:help":
        await help_command(update, context)
    elif data == "menu:settings":
        await settings_command(update, context)
    elif data.startswith("settings:lang:"):
        new_lang = data.split(":")[-1]
        if new_lang in {"ar", "en"}:
            db.set_user_language(user_id, new_lang)
            await query.message.reply_text(
                t(new_lang, "lang_switched"),
                reply_markup=main_menu_keyboard(new_lang, is_admin=db.is_admin(user_id, config.admin_ids)),
            )
    elif data.startswith("play_idx:"):
        if not _can_control_group(update, db, config):
            await query.message.reply_text(t(lang, "dj_only"))
            return
        idx = int(data.split(":", 1)[1])
        cached: List[Dict[str, object]] = context.chat_data.get("last_results", [])
        if 0 <= idx < len(cached):
            raw = cached[idx]
            track = Track(**raw)  # type: ignore[arg-type]
            player.play_now(chat_id, track)
            db.log_play(user_id, chat_id, track.to_dict())
            await send_now_playing_card(update, context, chat_id, lang, user_id)
    elif data.startswith("player:"):
        if not _can_control_group(update, db, config):
            await query.message.reply_text(t(lang, "dj_only"))
            return
        action = data.split(":", 1)[1]
        if action == "pause":
            player.pause(chat_id)
        elif action == "resume":
            player.resume(chat_id)
        elif action == "next":
            player.skip(chat_id)
        elif action == "prev":
            player.previous(chat_id)
        elif action == "replay":
            player.replay(chat_id)
        elif action == "stop":
            player.stop(chat_id)
            await query.message.reply_text("تم الإيقاف." if lang == "ar" else "Stopped.")
            return
        elif action == "shuffle":
            player.toggle_shuffle(chat_id)
        elif action == "repeat":
            player.cycle_repeat(chat_id)
        elif action == "queue":
            await queue_command(update, context)
            return
        elif action == "fav":
            current = player.get(chat_id).current
            if current:
                fav_ids = {f["track_id"] for f in db.list_favorites(user_id)}
                if current.track_id in fav_ids:
                    db.remove_favorite(user_id, current.track_id)
                    await query.message.reply_text(t(lang, "fav_removed"))
                else:
                    db.add_favorite(user_id, current.to_dict())
                    await query.message.reply_text(t(lang, "fav_added"))
                return
        await send_now_playing_card(update, context, chat_id, lang, user_id)
    elif data == "queue:clear":
        if not _can_control_group(update, db, config):
            await query.message.reply_text(t(lang, "dj_only"))
            return
        player.clear_queue(chat_id)
        await query.message.reply_text(t(lang, "queue_cleared"))
