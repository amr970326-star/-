"""AVIX MUSIC — Official & legal music search service.

Integrates:
1. iTunes Search API (free, no key needed — 30s official audio preview + Apple Music link)
2. Deezer Public API (free, no key needed — 30s official audio preview + Deezer link)
3. Jamendo API v3.0 (optional JAMENDO_CLIENT_ID — full-length Creative Commons streams)
4. Local SQLite licensed catalog

Zero YouTube scraping or unauthorized audio downloading.
"""

from __future__ import annotations

import logging
from dataclasses import asdict, dataclass
from typing import Dict, List, Optional

try:
    import httpx
except ImportError:
    httpx = None  # Allows running offline unit tests cleanly

from config import Config
from database import Database

logger = logging.getLogger(__name__)


@dataclass
class Track:
    track_id: str
    title: str
    artist: str
    duration: int
    source: str
    source_url: str = ""
    audio_url: str = ""
    album: str = ""
    license: str = ""
    is_preview: bool = False

    def to_dict(self) -> Dict[str, object]:
        return asdict(self)


def format_duration(seconds: int) -> str:
    secs = max(0, int(seconds or 0))
    minutes, rem = divmod(secs, 60)
    hours, minutes = divmod(minutes, 60)
    if hours > 0:
        return f"{hours}:{minutes:02d}:{rem:02d}"
    return f"{minutes:02d}:{rem:02d}"


class MusicSearchService:
    def __init__(self, config: Config, db: Database) -> None:
        self.config = config
        self.db = db

    async def search(self, query: str, limit: int = 8) -> List[Track]:
        cleaned = (query or "").strip()
        if not cleaned:
            return []

        results: List[Track] = []
        if self.db.get_setting("source_library_enabled", "true") == "true":
            results.extend(self.search_library(cleaned))

        if httpx is not None:
            if self.db.get_setting("source_deezer_enabled", "true") == "true":
                results.extend(await self._search_deezer(cleaned, limit=limit))
            if self.db.get_setting("source_itunes_enabled", "true") == "true":
                results.extend(await self._search_itunes(cleaned, limit=limit))
            if (
                self.db.get_setting("source_jamendo_enabled", "true") == "true"
                and self.config.jamendo_client_id
            ):
                results.extend(await self._search_jamendo(cleaned, limit=limit))

        # Deduplicate while preserving order
        seen = set()
        unique: List[Track] = []
        for item in results:
            key = (item.title.lower(), item.artist.lower(), item.source)
            if key in seen:
                continue
            seen.add(key)
            unique.append(item)
        return unique[: max(1, limit)]

    def search_library(self, query: str = "", category: str = "") -> List[Track]:
        rows = self.db.search_library(query=query, category=category)
        return [
            Track(
                track_id=str(row["track_id"]),
                title=str(row["title"]),
                artist=str(row["artist"]),
                duration=int(row.get("duration") or 0),
                source="library",
                source_url=str(row.get("source_url") or ""),
                audio_url=str(row.get("audio_url") or ""),
                license=str(row.get("license") or "Licensed"),
                is_preview=False,
            )
            for row in rows
        ]

    async def _search_itunes(self, query: str, limit: int = 5) -> List[Track]:
        url = "https://itunes.apple.com/search"
        params = {"term": query, "media": "music", "entity": "song", "limit": str(limit)}
        try:
            async with httpx.AsyncClient(timeout=self.config.request_timeout_seconds) as client:
                response = await client.get(url, params=params)
                response.raise_for_status()
                payload = response.json()
        except Exception as exc:
            logger.warning("iTunes search failed: %s", exc)
            self.db.log_event("WARNING", "music_search.itunes", str(exc))
            return []

        tracks: List[Track] = []
        for item in payload.get("results", []):
            track_id = item.get("trackId")
            if not track_id:
                continue
            tracks.append(
                Track(
                    track_id=f"itunes-{track_id}",
                    title=str(item.get("trackName") or "Unknown Title"),
                    artist=str(item.get("artistName") or "Unknown Artist"),
                    duration=int((item.get("trackTimeMillis") or 0) // 1000),
                    source="itunes",
                    source_url=str(item.get("trackViewUrl") or ""),
                    audio_url=str(item.get("previewUrl") or ""),
                    album=str(item.get("collectionName") or ""),
                    license="Apple iTunes Preview (30s Official)",
                    is_preview=True,
                )
            )
        return tracks

    async def _search_deezer(self, query: str, limit: int = 5) -> List[Track]:
        url = "https://api.deezer.com/search"
        params = {"q": query, "limit": str(limit)}
        try:
            async with httpx.AsyncClient(timeout=self.config.request_timeout_seconds) as client:
                response = await client.get(url, params=params)
                response.raise_for_status()
                payload = response.json()
        except Exception as exc:
            logger.warning("Deezer search failed: %s", exc)
            self.db.log_event("WARNING", "music_search.deezer", str(exc))
            return []

        tracks: List[Track] = []
        for item in payload.get("data", []):
            track_id = item.get("id")
            if not track_id:
                continue
            artist_obj = item.get("artist") or {}
            album_obj = item.get("album") or {}
            tracks.append(
                Track(
                    track_id=f"deezer-{track_id}",
                    title=str(item.get("title") or "Unknown Title"),
                    artist=str(artist_obj.get("name") or "Unknown Artist"),
                    duration=int(item.get("duration") or 0),
                    source="deezer",
                    source_url=str(item.get("link") or ""),
                    audio_url=str(item.get("preview") or ""),
                    album=str(album_obj.get("title") or ""),
                    license="Deezer Official Preview (30s)",
                    is_preview=True,
                )
            )
        return tracks

    async def _search_jamendo(self, query: str, limit: int = 5) -> List[Track]:
        url = "https://api.jamendo.com/v3.0/tracks/"
        params = {
            "client_id": self.config.jamendo_client_id,
            "format": "json",
            "limit": str(limit),
            "search": query,
            "audioformat": "mp32",
        }
        try:
            async with httpx.AsyncClient(timeout=self.config.request_timeout_seconds) as client:
                response = await client.get(url, params=params)
                response.raise_for_status()
                payload = response.json()
        except Exception as exc:
            logger.warning("Jamendo search failed: %s", exc)
            self.db.log_event("WARNING", "music_search.jamendo", str(exc))
            return []

        tracks: List[Track] = []
        for item in payload.get("results", []):
            track_id = item.get("id")
            if not track_id:
                continue
            tracks.append(
                Track(
                    track_id=f"jamendo-{track_id}",
                    title=str(item.get("name") or "Unknown Title"),
                    artist=str(item.get("artist_name") or "Unknown Artist"),
                    duration=int(item.get("duration") or 0),
                    source="jamendo",
                    source_url=str(item.get("shareurl") or ""),
                    audio_url=str(item.get("audio") or ""),
                    album=str(item.get("album_name") or ""),
                    license=str(item.get("license_ccurl") or "Creative Commons"),
                    is_preview=False,
                )
            )
        return tracks

    async def resolve_deezer_track(self, track_id: str) -> Optional[Track]:
        if httpx is None or not track_id.isdigit():
            return None
        url = f"https://api.deezer.com/track/{track_id}"
        try:
            async with httpx.AsyncClient(timeout=self.config.request_timeout_seconds) as client:
                response = await client.get(url)
                response.raise_for_status()
                item = response.json()
        except Exception as exc:
            logger.warning("Deezer track lookup failed: %s", exc)
            return None

        if not item.get("id"):
            return None
        artist_obj = item.get("artist") or {}
        return Track(
            track_id=f"deezer-{item['id']}",
            title=str(item.get("title") or "Unknown Title"),
            artist=str(artist_obj.get("name") or "Unknown Artist"),
            duration=int(item.get("duration") or 0),
            source="deezer",
            source_url=str(item.get("link") or ""),
            audio_url=str(item.get("preview") or ""),
            license="Deezer Official Preview (30s)",
            is_preview=True,
        )
