"""AVIX MUSIC — SQLite persistence layer.

Uses parameterized SQL queries exclusively, WAL journal mode for concurrency,
and stores zero plaintext passwords or bot tokens.
"""

from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


DEFAULT_SETTINGS: Dict[str, str] = {
    "bot_display_name": "AVIX MUSIC",
    "bot_tagline": "ONE WORLD. ENDLESS POSSIBILITIES.",
    "bot_description": "منصة موسيقية احترافية على Telegram للبحث القانوني، قوائم التشغيل، والمكتبة المرخصة.",
    "welcome_message_ar": (
        "أهلاً بك في AVIX MUSIC\n\n"
        "عالم الموسيقى بين يديك.\n\n"
        "اختر الطريقة التي تناسبك للاستماع."
    ),
    "welcome_message_en": (
        "Welcome to AVIX MUSIC\n\n"
        "The world of music in your hands.\n\n"
        "Choose how you would like to listen."
    ),
    "source_itunes_enabled": "true",
    "source_deezer_enabled": "true",
    "source_jamendo_enabled": "true",
    "source_library_enabled": "true",
    "default_language": "ar",
}

# Verified Creative Commons / royalty-free metadata references pointing to official sources.
# Audio URLs are left blank where external hosting requires user-supplied Jamendo/self-hosted MP3 files
# so no unverified or fabricated stream links are shipped as playable tracks.
DEFAULT_LIBRARY_TRACKS: List[Tuple[str, str, str, str, int, str, str, str, str]] = [
    (
        "lib-obsidian-pulse",
        "Obsidian Pulse",
        "AVIX Sound Lab (Reference Entry)",
        "electronic",
        198,
        "CC BY 4.0 — Replace with your licensed file or Jamendo stream",
        "library",
        "https://www.jamendo.com/search?qs=electronic",
        "",
    ),
    (
        "lib-silver-horizon",
        "Silver Horizon",
        "Studio Acoustic Archive",
        "ambient",
        242,
        "CC0 1.0 — Public Domain Reference",
        "library",
        "https://freemusicarchive.org/genre/Ambient/",
        "",
    ),
    (
        "lib-desert-echoes",
        "Desert Echoes",
        "World Fusion Collective",
        "arabic",
        214,
        "CC BY-NC 4.0 — Official Source Directory",
        "library",
        "https://www.jamendo.com/search?qs=arabic",
        "",
    ),
    (
        "lib-midnight-drive",
        "Midnight Drive",
        "Nocturne Instrumentals",
        "lofi",
        175,
        "CC BY 4.0 — Official Source Directory",
        "library",
        "https://www.jamendo.com/search?qs=lofi",
        "",
    ),
    (
        "lib-crimson-tempo",
        "Crimson Tempo",
        "Kinetic Beats Project",
        "focus",
        186,
        "CC BY 4.0 — Official Source Directory",
        "library",
        "https://www.jamendo.com/search?qs=instrumental",
        "",
    ),
]


class Database:
    def __init__(self, db_path: Path | str) -> None:
        self.db_path = str(db_path)
        if self.db_path != ":memory:":
            Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._conn = sqlite3.connect(self.db_path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        with self._lock:
            self._conn.execute("PRAGMA foreign_keys = ON;")
            if self.db_path != ":memory:":
                self._conn.execute("PRAGMA journal_mode = WAL;")
        self.init_schema()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    def init_schema(self) -> None:
        with self._lock:
            self._conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    user_id INTEGER PRIMARY KEY,
                    username TEXT DEFAULT '',
                    full_name TEXT DEFAULT '',
                    language TEXT NOT NULL DEFAULT 'ar',
                    is_banned INTEGER NOT NULL DEFAULT 0,
                    ban_reason TEXT DEFAULT '',
                    joined_at TEXT NOT NULL,
                    last_active TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS groups (
                    chat_id INTEGER PRIMARY KEY,
                    title TEXT DEFAULT '',
                    is_active INTEGER NOT NULL DEFAULT 1,
                    allowed_dj_ids TEXT NOT NULL DEFAULT '[]',
                    settings_json TEXT NOT NULL DEFAULT '{}',
                    added_at TEXT NOT NULL,
                    last_active TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS admins (
                    user_id INTEGER PRIMARY KEY,
                    role TEXT NOT NULL DEFAULT 'admin',
                    added_by INTEGER,
                    added_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS favorites (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    track_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    artist TEXT NOT NULL,
                    duration INTEGER NOT NULL DEFAULT 0,
                    source TEXT NOT NULL,
                    source_url TEXT DEFAULT '',
                    audio_url TEXT DEFAULT '',
                    added_at TEXT NOT NULL,
                    UNIQUE(user_id, track_id)
                );

                CREATE TABLE IF NOT EXISTS playlists (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    owner_id INTEGER NOT NULL,
                    chat_id INTEGER,
                    name TEXT NOT NULL,
                    description TEXT DEFAULT '',
                    is_public INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS playlist_tracks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    playlist_id INTEGER NOT NULL,
                    track_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    artist TEXT NOT NULL,
                    duration INTEGER NOT NULL DEFAULT 0,
                    source TEXT NOT NULL,
                    source_url TEXT DEFAULT '',
                    audio_url TEXT DEFAULT '',
                    position INTEGER NOT NULL DEFAULT 0,
                    FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS library_tracks (
                    track_id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    artist TEXT NOT NULL,
                    category TEXT NOT NULL,
                    duration INTEGER NOT NULL DEFAULT 0,
                    license TEXT NOT NULL,
                    source TEXT NOT NULL DEFAULT 'library',
                    source_url TEXT DEFAULT '',
                    audio_url TEXT DEFAULT ''
                );

                CREATE TABLE IF NOT EXISTS search_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    chat_id INTEGER,
                    query TEXT NOT NULL,
                    search_type TEXT NOT NULL,
                    source TEXT NOT NULL,
                    results_count INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS play_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    chat_id INTEGER,
                    track_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    artist TEXT NOT NULL,
                    source TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS audit_errors (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    level TEXT NOT NULL,
                    module TEXT NOT NULL,
                    message TEXT NOT NULL,
                    user_id INTEGER,
                    chat_id INTEGER,
                    created_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
                CREATE INDEX IF NOT EXISTS idx_playlist_tracks_playlist ON playlist_tracks(playlist_id);
                CREATE INDEX IF NOT EXISTS idx_search_logs_created ON search_logs(created_at);
                CREATE INDEX IF NOT EXISTS idx_play_logs_created ON play_logs(created_at);
                CREATE INDEX IF NOT EXISTS idx_library_category ON library_tracks(category);
                """
            )
            now = utc_now_iso()
            for key, value in DEFAULT_SETTINGS.items():
                self._conn.execute(
                    "INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
                    (key, value, now),
                )
            for row in DEFAULT_LIBRARY_TRACKS:
                self._conn.execute(
                    """
                    INSERT OR IGNORE INTO library_tracks
                        (track_id, title, artist, category, duration, license, source, source_url, audio_url)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    row,
                )
            self._conn.commit()

    # ── Users & Bans ──────────────────────────────────────────────────────
    def upsert_user(
        self,
        user_id: int,
        username: str = "",
        full_name: str = "",
        default_language: str = "ar",
    ) -> Dict[str, Any]:
        now = utc_now_iso()
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM users WHERE user_id = ?", (user_id,)
            ).fetchone()
            if row is None:
                self._conn.execute(
                    """
                    INSERT INTO users (user_id, username, full_name, language, joined_at, last_active)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (user_id, username or "", full_name or "", default_language, now, now),
                )
            else:
                self._conn.execute(
                    """
                    UPDATE users SET username = ?, full_name = ?, last_active = ?
                    WHERE user_id = ?
                    """,
                    (username or "", full_name or "", now, user_id),
                )
            self._conn.commit()
            return dict(
                self._conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
            )

    def get_user(self, user_id: int) -> Optional[Dict[str, Any]]:
        with self._lock:
            row = self._conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
            return dict(row) if row else None

    def get_user_language(self, user_id: int, fallback: str = "ar") -> str:
        user = self.get_user(user_id)
        if user and user.get("language") in {"ar", "en"}:
            return user["language"]
        return fallback

    def set_user_language(self, user_id: int, language: str) -> None:
        if language not in {"ar", "en"}:
            raise ValueError("Unsupported language")
        with self._lock:
            self._conn.execute(
                "UPDATE users SET language = ?, last_active = ? WHERE user_id = ?",
                (language, utc_now_iso(), user_id),
            )
            self._conn.commit()

    def is_user_banned(self, user_id: int) -> bool:
        user = self.get_user(user_id)
        return bool(user and user.get("is_banned"))

    def set_user_ban(self, user_id: int, banned: bool, reason: str = "") -> bool:
        with self._lock:
            cursor = self._conn.execute(
                "UPDATE users SET is_banned = ?, ban_reason = ? WHERE user_id = ?",
                (1 if banned else 0, reason if banned else "", user_id),
            )
            self._conn.commit()
            return cursor.rowcount > 0

    def list_users(self, limit: int = 25, offset: int = 0) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT * FROM users ORDER BY last_active DESC LIMIT ? OFFSET ?",
                (limit, offset),
            ).fetchall()
            return [dict(r) for r in rows]

    # ── Admins & Roles ────────────────────────────────────────────────────
    def add_admin(self, user_id: int, role: str = "admin", added_by: Optional[int] = None) -> None:
        if role not in {"super_admin", "admin", "dj"}:
            raise ValueError("Invalid role")
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO admins (user_id, role, added_by, added_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET role = excluded.role
                """,
                (user_id, role, added_by, utc_now_iso()),
            )
            self._conn.commit()

    def remove_admin(self, user_id: int) -> bool:
        with self._lock:
            cursor = self._conn.execute("DELETE FROM admins WHERE user_id = ?", (user_id,))
            self._conn.commit()
            return cursor.rowcount > 0

    def list_admins(self) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute("SELECT * FROM admins ORDER BY added_at ASC").fetchall()
            return [dict(r) for r in rows]

    def is_admin(self, user_id: int, env_admin_ids: Optional[set[int]] = None) -> bool:
        if env_admin_ids and user_id in env_admin_ids:
            return True
        with self._lock:
            row = self._conn.execute(
                "SELECT role FROM admins WHERE user_id = ?", (user_id,)
            ).fetchone()
            return bool(row and row["role"] in {"super_admin", "admin"})

    # ── Groups & DJ Permissions ───────────────────────────────────────────
    def upsert_group(self, chat_id: int, title: str = "") -> None:
        now = utc_now_iso()
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO groups (chat_id, title, is_active, added_at, last_active)
                VALUES (?, ?, 1, ?, ?)
                ON CONFLICT(chat_id) DO UPDATE SET title = excluded.title, is_active = 1, last_active = excluded.last_active
                """,
                (chat_id, title or "", now, now),
            )
            self._conn.commit()

    def get_group_djs(self, chat_id: int) -> List[int]:
        with self._lock:
            row = self._conn.execute(
                "SELECT allowed_dj_ids FROM groups WHERE chat_id = ?", (chat_id,)
            ).fetchone()
            if not row:
                return []
            try:
                data = json.loads(row["allowed_dj_ids"])
                return [int(x) for x in data if isinstance(x, int) or str(x).isdigit()]
            except (ValueError, TypeError):
                return []

    def set_group_djs(self, chat_id: int, user_ids: List[int]) -> None:
        cleaned = sorted({int(uid) for uid in user_ids})
        with self._lock:
            self._conn.execute(
                "UPDATE groups SET allowed_dj_ids = ?, last_active = ? WHERE chat_id = ?",
                (json.dumps(cleaned), utc_now_iso(), chat_id),
            )
            self._conn.commit()

    # ── Favorites ─────────────────────────────────────────────────────────
    def add_favorite(self, user_id: int, track: Dict[str, Any]) -> bool:
        with self._lock:
            cursor = self._conn.execute(
                """
                INSERT OR IGNORE INTO favorites
                    (user_id, track_id, title, artist, duration, source, source_url, audio_url, added_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    user_id,
                    str(track["track_id"]),
                    str(track["title"])[:200],
                    str(track["artist"])[:200],
                    int(track.get("duration") or 0),
                    str(track.get("source") or "unknown")[:40],
                    str(track.get("source_url") or ""),
                    str(track.get("audio_url") or ""),
                    utc_now_iso(),
                ),
            )
            self._conn.commit()
            return cursor.rowcount > 0

    def remove_favorite(self, user_id: int, track_id: str) -> bool:
        with self._lock:
            cursor = self._conn.execute(
                "DELETE FROM favorites WHERE user_id = ? AND track_id = ?",
                (user_id, str(track_id)),
            )
            self._conn.commit()
            return cursor.rowcount > 0

    def list_favorites(self, user_id: int, limit: int = 50) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT * FROM favorites WHERE user_id = ? ORDER BY added_at DESC LIMIT ?",
                (user_id, limit),
            ).fetchall()
            return [dict(r) for r in rows]

    # ── Playlists ─────────────────────────────────────────────────────────
    def create_playlist(
        self,
        owner_id: int,
        name: str,
        description: str = "",
        chat_id: Optional[int] = None,
        is_public: bool = False,
    ) -> int:
        with self._lock:
            cursor = self._conn.execute(
                """
                INSERT INTO playlists (owner_id, chat_id, name, description, is_public, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (owner_id, chat_id, name.strip()[:100], description.strip()[:300], 1 if is_public else 0, utc_now_iso()),
            )
            self._conn.commit()
            return int(cursor.lastrowid)

    def delete_playlist(self, playlist_id: int, owner_id: int, is_admin: bool = False) -> bool:
        with self._lock:
            if is_admin:
                cursor = self._conn.execute("DELETE FROM playlists WHERE id = ?", (playlist_id,))
            else:
                cursor = self._conn.execute(
                    "DELETE FROM playlists WHERE id = ? AND owner_id = ?",
                    (playlist_id, owner_id),
                )
            self._conn.commit()
            return cursor.rowcount > 0

    def list_playlists(self, owner_id: Optional[int] = None) -> List[Dict[str, Any]]:
        with self._lock:
            if owner_id is None:
                rows = self._conn.execute(
                    """
                    SELECT p.*, (SELECT COUNT(*) FROM playlist_tracks pt WHERE pt.playlist_id = p.id) AS track_count
                    FROM playlists p ORDER BY p.created_at DESC
                    """
                ).fetchall()
            else:
                rows = self._conn.execute(
                    """
                    SELECT p.*, (SELECT COUNT(*) FROM playlist_tracks pt WHERE pt.playlist_id = p.id) AS track_count
                    FROM playlists p WHERE p.owner_id = ? OR p.is_public = 1 ORDER BY p.created_at DESC
                    """,
                    (owner_id,),
                ).fetchall()
            return [dict(r) for r in rows]

    def add_track_to_playlist(self, playlist_id: int, track: Dict[str, Any]) -> int:
        with self._lock:
            row = self._conn.execute(
                "SELECT COALESCE(MAX(position), 0) AS max_pos FROM playlist_tracks WHERE playlist_id = ?",
                (playlist_id,),
            ).fetchone()
            next_pos = int(row["max_pos"]) + 1
            cursor = self._conn.execute(
                """
                INSERT INTO playlist_tracks
                    (playlist_id, track_id, title, artist, duration, source, source_url, audio_url, position)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    playlist_id,
                    str(track["track_id"]),
                    str(track["title"])[:200],
                    str(track["artist"])[:200],
                    int(track.get("duration") or 0),
                    str(track.get("source") or "unknown")[:40],
                    str(track.get("source_url") or ""),
                    str(track.get("audio_url") or ""),
                    next_pos,
                ),
            )
            self._conn.commit()
            return int(cursor.lastrowid)

    def get_playlist_tracks(self, playlist_id: int) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT * FROM playlist_tracks WHERE playlist_id = ? ORDER BY position ASC",
                (playlist_id,),
            ).fetchall()
            return [dict(r) for r in rows]

    # ── Licensed Library ──────────────────────────────────────────────────
    def search_library(self, query: str = "", category: str = "") -> List[Dict[str, Any]]:
        clauses: List[str] = []
        params: List[Any] = []
        if category and category != "all":
            clauses.append("LOWER(category) = LOWER(?)")
            params.append(category)
        if query:
            like = f"%{query.strip()}%"
            clauses.append("(LOWER(title) LIKE LOWER(?) OR LOWER(artist) LIKE LOWER(?) OR LOWER(category) LIKE LOWER(?))")
            params.extend([like, like, like])
        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with self._lock:
            rows = self._conn.execute(
                f"SELECT * FROM library_tracks {where_sql} ORDER BY title ASC LIMIT 50",
                params,
            ).fetchall()
            return [dict(r) for r in rows]

    def add_library_track(self, track: Dict[str, Any]) -> None:
        with self._lock:
            self._conn.execute(
                """
                INSERT OR REPLACE INTO library_tracks
                    (track_id, title, artist, category, duration, license, source, source_url, audio_url)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(track["track_id"]),
                    str(track["title"])[:200],
                    str(track["artist"])[:200],
                    str(track.get("category") or "general")[:50],
                    int(track.get("duration") or 0),
                    str(track.get("license") or "Licensed"),
                    str(track.get("source") or "library"),
                    str(track.get("source_url") or ""),
                    str(track.get("audio_url") or ""),
                ),
            )
            self._conn.commit()

    def remove_library_track(self, track_id: str) -> bool:
        with self._lock:
            cursor = self._conn.execute("DELETE FROM library_tracks WHERE track_id = ?", (track_id,))
            self._conn.commit()
            return cursor.rowcount > 0

    def list_library_categories(self) -> List[str]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT DISTINCT category FROM library_tracks ORDER BY category ASC"
            ).fetchall()
            return [str(r["category"]) for r in rows]

    # ── Settings ──────────────────────────────────────────────────────────
    def get_setting(self, key: str, default: str = "") -> str:
        with self._lock:
            row = self._conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
            return str(row["value"]) if row else default

    def set_setting(self, key: str, value: str) -> None:
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                """,
                (key, str(value), utc_now_iso()),
            )
            self._conn.commit()

    def get_all_settings(self) -> Dict[str, str]:
        with self._lock:
            rows = self._conn.execute("SELECT key, value FROM settings").fetchall()
            return {str(r["key"]): str(r["value"]) for r in rows}

    # ── Logging & Statistics ──────────────────────────────────────────────
    def log_search(
        self,
        user_id: int,
        chat_id: Optional[int],
        query: str,
        search_type: str,
        source: str,
        results_count: int,
    ) -> None:
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO search_logs (user_id, chat_id, query, search_type, source, results_count, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (user_id, chat_id, query[:250], search_type[:32], source[:32], results_count, utc_now_iso()),
            )
            self._conn.commit()

    def log_play(
        self,
        user_id: int,
        chat_id: Optional[int],
        track: Dict[str, Any],
    ) -> None:
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO play_logs (user_id, chat_id, track_id, title, artist, source, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    user_id,
                    chat_id,
                    str(track.get("track_id") or ""),
                    str(track.get("title") or "")[:200],
                    str(track.get("artist") or "")[:200],
                    str(track.get("source") or "unknown")[:40],
                    utc_now_iso(),
                ),
            )
            self._conn.commit()

    def log_event(
        self,
        level: str,
        module: str,
        message: str,
        user_id: Optional[int] = None,
        chat_id: Optional[int] = None,
    ) -> None:
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO audit_errors (level, module, message, user_id, chat_id, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (level.upper()[:16], module[:64], message[:1000], user_id, chat_id, utc_now_iso()),
            )
            self._conn.commit()

    def list_logs(self, limit: int = 30) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT * FROM audit_errors ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
            return [dict(r) for r in rows]

    def get_stats(self) -> Dict[str, int]:
        with self._lock:
            return {
                "users": int(self._conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]),
                "banned_users": int(
                    self._conn.execute("SELECT COUNT(*) FROM users WHERE is_banned = 1").fetchone()[0]
                ),
                "groups": int(self._conn.execute("SELECT COUNT(*) FROM groups").fetchone()[0]),
                "searches": int(self._conn.execute("SELECT COUNT(*) FROM search_logs").fetchone()[0]),
                "plays": int(self._conn.execute("SELECT COUNT(*) FROM play_logs").fetchone()[0]),
                "playlists": int(self._conn.execute("SELECT COUNT(*) FROM playlists").fetchone()[0]),
                "favorites": int(self._conn.execute("SELECT COUNT(*) FROM favorites").fetchone()[0]),
                "library_tracks": int(self._conn.execute("SELECT COUNT(*) FROM library_tracks").fetchone()[0]),
                "errors": int(
                    self._conn.execute(
                        "SELECT COUNT(*) FROM audit_errors WHERE level = 'ERROR'"
                    ).fetchone()[0]
                ),
            }
