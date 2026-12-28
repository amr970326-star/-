"""AVIX MUSIC — Main Telegram Bot Entry Point.

ONE WORLD. ENDLESS POSSIBILITIES.
"""

from __future__ import annotations

import logging
import sys

from telegram import Update
from telegram.ext import (
    Application,
    CallbackQueryHandler,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

from config import load_config, mask_secret
from database import Database
from handlers.admin_handlers import admin_callback_handler, admin_command
from handlers.group_handlers import set_dj_command, voice_status_command
from handlers.user_handlers import (
    about_command,
    favorites_command,
    help_command,
    pause_command,
    play_command,
    previous_command,
    queue_command,
    resume_command,
    search_command,
    settings_command,
    skip_command,
    start_command,
    stop_command,
    text_message_handler,
    user_callback_handler,
)
from services.music_search import MusicSearchService
from services.player import PlaybackManager
from services.voice_chat import VoiceChatBridge


def configure_logging(level_name: str) -> None:
    level = getattr(logging, level_name.upper(), logging.INFO)
    logging.basicConfig(
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        level=level,
    )
    # Reduce noisy HTTP token logs
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("telegram").setLevel(logging.INFO)


async def global_error_handler(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    config = context.bot_data.get("config")
    db: Database | None = context.bot_data.get("db")
    secret = config.bot_token if config else ""
    safe_msg = mask_secret(str(context.error), secret)
    logging.getLogger("avix.error").error("Unhandled exception: %s", safe_msg)
    if db is not None:
        user_id = update.effective_user.id if isinstance(update, Update) and update.effective_user else None
        chat_id = update.effective_chat.id if isinstance(update, Update) and update.effective_chat else None
        db.log_event("ERROR", "bot", safe_msg, user_id=user_id, chat_id=chat_id)


def build_application():
    config = load_config()
    configure_logging(config.log_level)

    if not config.bot_token or config.bot_token == "YOUR_TELEGRAM_BOT_TOKEN_HERE":
        raise SystemExit(
            "Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and add your BotFather token."
        )

    db = Database(config.database_path)
    for admin_id in config.admin_ids:
        db.add_admin(admin_id, role="super_admin")

    app = Application.builder().token(config.bot_token).build()
    app.bot_data["config"] = config
    app.bot_data["db"] = db
    app.bot_data["search"] = MusicSearchService(config, db)
    app.bot_data["player"] = PlaybackManager(max_queue_size=config.max_queue_size)
    app.bot_data["voice_chat"] = VoiceChatBridge(config)

    # Core required commands
    app.add_handler(CommandHandler("start", start_command))
    app.add_handler(CommandHandler("help", help_command))
    app.add_handler(CommandHandler("search", search_command))
    app.add_handler(CommandHandler("play", play_command))
    app.add_handler(CommandHandler("pause", pause_command))
    app.add_handler(CommandHandler("resume", resume_command))
    app.add_handler(CommandHandler("skip", skip_command))
    app.add_handler(CommandHandler("previous", previous_command))
    app.add_handler(CommandHandler("queue", queue_command))
    app.add_handler(CommandHandler("stop", stop_command))
    app.add_handler(CommandHandler("favorites", favorites_command))
    app.add_handler(CommandHandler("settings", settings_command))
    app.add_handler(CommandHandler("admin", admin_command))
    app.add_handler(CommandHandler("about", about_command))

    # Group & Voice Chat helpers
    app.add_handler(CommandHandler("voicestatus", voice_status_command))
    app.add_handler(CommandHandler("setdj", set_dj_command))

    # Callback routers
    app.add_handler(CallbackQueryHandler(admin_callback_handler, pattern=r"^admin:"))
    app.add_handler(CallbackQueryHandler(user_callback_handler))

    # Free-text song search & URL detection
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, text_message_handler))
    app.add_error_handler(global_error_handler)
    return app


def main() -> None:
    app = build_application()
    logging.getLogger("avix").info("AVIX MUSIC Bot started. ONE WORLD. ENDLESS POSSIBILITIES.")
    try:
        app.run_polling(drop_pending_updates=True)
    finally:
        db = app.bot_data.get("db")
        if db is not None:
            db.close()


if __name__ == "__main__":
    sys.exit(main() or 0)
