"""AVIX MUSIC — Safe Music URL detector & validator.

Validates http/https URLs strictly, blocks loopback/private/link-local addresses
to prevent SSRF, identifies supported music platforms, and clearly marks
whether direct legal streaming is permitted or whether the official link must be opened.
"""

from __future__ import annotations

import ipaddress
import re
from dataclasses import dataclass
from typing import Optional
from urllib.parse import urlparse


@dataclass(frozen=True)
class ParsedMusicUrl:
    valid: bool
    platform: str
    url: str
    item_type: str
    item_id: str
    supports_direct_stream: bool
    reason: str


PLATFORM_RULES = [
    ("Spotify", re.compile(r"(^|\.)open\.spotify\.com$", re.I), False),
    ("Apple Music", re.compile(r"(^|\.)music\.apple\.com$", re.I), False),
    ("Deezer", re.compile(r"(^|\.)(deezer\.com|deezer\.page\.link)$", re.I), True),
    ("SoundCloud", re.compile(r"(^|\.)(soundcloud\.com|on\.soundcloud\.com)$", re.I), False),
    ("Jamendo", re.compile(r"(^|\.)jamendo\.com$", re.I), True),
    ("YouTube Music", re.compile(r"(^|\.)music\.youtube\.com$", re.I), False),
    ("YouTube", re.compile(r"(^|\.)(youtube\.com|youtu\.be)$", re.I), False),
    ("Anghami", re.compile(r"(^|\.)(anghami\.com|play\.anghami\.com)$", re.I), False),
    ("Tidal", re.compile(r"(^|\.)tidal\.com$", re.I), False),
]


def _is_unsafe_host(hostname: str) -> bool:
    host = hostname.strip().lower()
    if not host or host in {"localhost", "localhost.localdomain"}:
        return True
    if host.endswith(".local") or host.endswith(".internal"):
        return True
    try:
        ip = ipaddress.ip_address(host)
        return (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_multicast
            or ip.is_reserved
            or ip.is_unspecified
        )
    except ValueError:
        return False


def _extract_item(platform: str, path: str) -> tuple[str, str]:
    parts = [p for p in path.split("/") if p]
    if not parts:
        return ("page", "")
    if platform == "Spotify" and len(parts) >= 2:
        return (parts[-2], parts[-1])
    if platform == "Deezer" and len(parts) >= 2:
        return (parts[-2], parts[-1])
    if platform == "Jamendo" and len(parts) >= 2:
        return (parts[0], parts[1])
    if platform in {"YouTube", "YouTube Music"}:
        return ("video", parts[-1])
    if platform == "Apple Music":
        return ("album_or_track", parts[-1])
    if platform == "SoundCloud":
        return ("track", parts[-1])
    return ("track", parts[-1])


def parse_music_url(raw_text: str) -> ParsedMusicUrl:
    candidate = (raw_text or "").strip()
    if not candidate or len(candidate) > 1000:
        return ParsedMusicUrl(False, "unknown", "", "invalid", "", False, "empty_or_too_long")

    parsed = urlparse(candidate)
    if parsed.scheme.lower() not in {"http", "https"}:
        return ParsedMusicUrl(False, "unknown", "", "invalid", "", False, "unsupported_scheme")

    hostname = parsed.hostname or ""
    if _is_unsafe_host(hostname):
        return ParsedMusicUrl(False, "unknown", "", "blocked", "", False, "unsafe_host")

    for name, pattern, supports_stream in PLATFORM_RULES:
        if pattern.search(hostname):
            item_type, item_id = _extract_item(name, parsed.path or "")
            reason = (
                "official_api_or_preview"
                if supports_stream
                else "official_link_only_no_direct_extraction"
            )
            return ParsedMusicUrl(
                valid=True,
                platform=name,
                url=parsed.geturl(),
                item_type=item_type,
                item_id=item_id,
                supports_direct_stream=supports_stream,
                reason=reason,
            )

    return ParsedMusicUrl(
        valid=False,
        platform="unsupported",
        url=parsed.geturl(),
        item_type="unknown",
        item_id="",
        supports_direct_stream=False,
        reason="unrecognized_music_platform",
    )


def extract_first_url(text: str) -> Optional[str]:
    if not text:
        return None
    match = re.search(r"https?://[^\s<>\"']+", text)
    return match.group(0) if match else None
