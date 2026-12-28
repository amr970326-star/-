"""AVIX MUSIC — Environment & runtime configuration.

All secrets are loaded strictly from environment variables (never hardcoded).
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Set

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    # python-dotenv is optional during isolated unit tests
    pass

BASE_DIR = Path(__file__).resolve().parent
ASSETS_DIR = BASE_DIR / "assets"
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)


def _parse_int_set(raw: str) -> Set[int]:
    result: Set[int] = set()
    for part in raw.split(","):
        cleaned = part.strip()
        if not cleaned:
            continue
        if cleaned.lstrip("-").isdigit():
            result.add(int(cleaned))
    return result


def _parse_bool(raw: str, default: bool = False) -> bool:
    if not raw:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Config:
    bot_token: str = ""
    admin_ids: Set[int] = field(default_factory=set)
    default_language: str = "ar"
    database_path: Path = DATA_DIR / "avix_music.db"
    card_image_path: Path = ASSETS_DIR / "avix_official_card.jpg"
    log_level: str = "INFO"

    # Official / legal music API credentials (optional; iTunes & Deezer public search work without keys)
    jamendo_client_id: str = ""
    spotify_client_id: str = ""
    spotify_client_secret: str = ""

    # Optional Telegram Group Voice Chat (requires PyTgCalls + MTProto user assistant session + FFmpeg)
    voice_chat_enabled: bool = False
    telegram_api_id: int = 0
    telegram_api_hash: str = ""
    assistant_session_string: str = ""

    # Playback & rate limiting
    max_queue_size: int = 100
    progress_update_interval: int = 5
    request_timeout_seconds: int = 10


def load_config() -> Config:
    raw_api_id = os.getenv("TELEGRAM_API_ID", "").strip()
    api_id = int(raw_api_id) if raw_api_id.isdigit() else 0

    default_lang = os.getenv("DEFAULT_LANGUAGE", "ar").strip().lower()
    if default_lang not in {"ar", "en"}:
        default_lang = "ar"

    db_env = os.getenv("DATABASE_PATH", "").strip()
    db_path = Path(db_env).expanduser().resolve() if db_env else DATA_DIR / "avix_music.db"

    card_env = os.getenv("AVIX_CARD_IMAGE_PATH", "").strip()
    card_path = Path(card_env).expanduser().resolve() if card_env else ASSETS_DIR / "avix_official_card.jpg"

    return Config(
        bot_token=os.getenv("TELEGRAM_BOT_TOKEN", "").strip(),
        admin_ids=_parse_int_set(os.getenv("ADMIN_IDS", "")),
        default_language=default_lang,
        database_path=db_path,
        card_image_path=card_path,
        log_level=os.getenv("LOG_LEVEL", "INFO").strip().upper() or "INFO",
        jamendo_client_id=os.getenv("JAMENDO_CLIENT_ID", "").strip(),
        spotify_client_id=os.getenv("SPOTIFY_CLIENT_ID", "").strip(),
        spotify_client_secret=os.getenv("SPOTIFY_CLIENT_SECRET", "").strip(),
        voice_chat_enabled=_parse_bool(os.getenv("VOICE_CHAT_ENABLED", "false")),
        telegram_api_id=api_id,
        telegram_api_hash=os.getenv("TELEGRAM_API_HASH", "").strip(),
        assistant_session_string=os.getenv("ASSISTANT_SESSION_STRING", "").strip(),
        max_queue_size=max(10, min(500, int(os.getenv("MAX_QUEUE_SIZE", "100") or "100"))),
        progress_update_interval=max(3, min(30, int(os.getenv("PROGRESS_UPDATE_INTERVAL", "5") or "5"))),
        request_timeout_seconds=max(5, min(30, int(os.getenv("REQUEST_TIMEOUT_SECONDS", "10") or "10"))),
    )


def mask_secret(text: str, secret: str) -> str:
    """Prevent accidental leaking of secrets inside logs or DB error entries."""
    if not text:
        return ""
    output = str(text)
    if secret and len(secret) >= 6:
        output = output.replace(secret, "[REDACTED]")
    return output
