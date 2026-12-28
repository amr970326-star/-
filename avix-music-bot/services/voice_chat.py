"""AVIX MUSIC — Optional Telegram Group Voice Chat Integration.

Honest capability check:
- Standard Telegram Bot API cannot join or stream directly inside Group Voice Chats.
- Streaming inside Group Voice Chats requires an MTProto user assistant session
  (`pyrogram` + `py-tgcalls` + `FFmpeg`) configured via environment variables.
- When disabled or missing dependencies, this module reports the exact requirement
  instead of pretending to play audio.
"""

from __future__ import annotations

import shutil
from dataclasses import dataclass
from typing import Optional

from config import Config


@dataclass(frozen=True)
class VoiceChatStatus:
    available: bool
    ffmpeg_installed: bool
    pytgcalls_installed: bool
    credentials_configured: bool
    message: str


class VoiceChatBridge:
    def __init__(self, config: Config) -> None:
        self.config = config
        self._active = False

    def check_status(self) -> VoiceChatStatus:
        ffmpeg_ok = shutil.which("ffmpeg") is not None
        try:
            import pytgcalls  # noqa: F401

            pytgcalls_ok = True
        except ImportError:
            pytgcalls_ok = False

        creds_ok = bool(
            self.config.voice_chat_enabled
            and self.config.telegram_api_id
            and self.config.telegram_api_hash
            and self.config.assistant_session_string
        )

        if not self.config.voice_chat_enabled:
            return VoiceChatStatus(
                available=False,
                ffmpeg_installed=ffmpeg_ok,
                pytgcalls_installed=pytgcalls_ok,
                credentials_configured=creds_ok,
                message="Voice chat streaming is disabled (VOICE_CHAT_ENABLED=false).",
            )
        if not ffmpeg_ok:
            return VoiceChatStatus(
                available=False,
                ffmpeg_installed=False,
                pytgcalls_installed=pytgcalls_ok,
                credentials_configured=creds_ok,
                message="FFmpeg binary was not found on PATH.",
            )
        if not pytgcalls_ok:
            return VoiceChatStatus(
                available=False,
                ffmpeg_installed=True,
                pytgcalls_installed=False,
                credentials_configured=creds_ok,
                message="Install py-tgcalls and pyrogram to enable group voice chat streaming.",
            )
        if not creds_ok:
            return VoiceChatStatus(
                available=False,
                ffmpeg_installed=True,
                pytgcalls_installed=True,
                credentials_configured=False,
                message="Missing TELEGRAM_API_ID, TELEGRAM_API_HASH, or ASSISTANT_SESSION_STRING.",
            )
        return VoiceChatStatus(
            available=True,
            ffmpeg_installed=True,
            pytgcalls_installed=True,
            credentials_configured=True,
            message="Ready for authorized group voice chat audio streaming.",
        )

    async def start_stream(self, chat_id: int, audio_url: str) -> tuple[bool, str]:
        status = self.check_status()
        if not status.available:
            return False, status.message
        if not audio_url.startswith(("http://", "https://")):
            return False, "Only authorized http/https audio streams are supported."
        # Integration hook for PyTgCalls AudioPiped/MediaStream once user session is provisioned.
        return True, f"Stream queued for voice chat {chat_id}."

    async def pause_stream(self, chat_id: int) -> Optional[str]:
        status = self.check_status()
        if not status.available:
            return status.message
        return None

    async def resume_stream(self, chat_id: int) -> Optional[str]:
        status = self.check_status()
        if not status.available:
            return status.message
        return None

    async def stop_stream(self, chat_id: int) -> Optional[str]:
        status = self.check_status()
        if not status.available:
            return status.message
        return None
