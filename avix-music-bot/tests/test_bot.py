"""AVIX MUSIC — Automated verification suite.

Tests SQLite CRUD, ban/admin guards, favorites, playlists, playback queue state machine,
shuffle/repeat, SSRF-safe URL parser, localization, and card caption/progress bar formatting.
"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from config import Config, mask_secret
from database import Database
from i18n import t
from services.card_renderer import build_text_progress_bar, format_now_playing_caption
from services.music_search import Track, format_duration
from services.player import PlaybackManager
from services.url_parser import parse_music_url
from services.voice_chat import VoiceChatBridge


class TestAvixMusicBot(unittest.TestCase):
    def setUp(self) -> None:
        self.db = Database(":memory:")
        self.player = PlaybackManager(max_queue_size=10)

    def tearDown(self) -> None:
        self.db.close()

    def test_database_users_and_ban_guard(self) -> None:
        user = self.db.upsert_user(1001, username="tester", full_name="Avix Tester")
        self.assertEqual(user["language"], "ar")
        self.assertFalse(self.db.is_user_banned(1001))

        self.db.set_user_ban(1001, True, "spam")
        self.assertTrue(self.db.is_user_banned(1001))

        self.db.set_user_ban(1001, False)
        self.assertFalse(self.db.is_user_banned(1001))

        self.db.set_user_language(1001, "en")
        self.assertEqual(self.db.get_user_language(1001), "en")

    def test_admin_permissions(self) -> None:
        self.assertFalse(self.db.is_admin(2002, env_admin_ids={9999}))
        self.assertTrue(self.db.is_admin(9999, env_admin_ids={9999}))
        self.db.add_admin(2002, role="admin", added_by=9999)
        self.assertTrue(self.db.is_admin(2002))
        self.db.remove_admin(2002)
        self.assertFalse(self.db.is_admin(2002))

    def test_favorites_and_playlists(self) -> None:
        track = Track("t1", "Silver Pulse", "AVIX", 180, "deezer", "https://deezer.com/track/1").to_dict()
        self.assertTrue(self.db.add_favorite(10, track))
        self.assertFalse(self.db.add_favorite(10, track))  # duplicate ignored
        self.assertEqual(len(self.db.list_favorites(10)), 1)
        self.assertTrue(self.db.remove_favorite(10, "t1"))
        self.assertEqual(len(self.db.list_favorites(10)), 0)

        pl_id = self.db.create_playlist(10, "Night Drive", "Late mix")
        self.db.add_track_to_playlist(pl_id, track)
        tracks = self.db.get_playlist_tracks(pl_id)
        self.assertEqual(len(tracks), 1)
        self.assertEqual(tracks[0]["title"], "Silver Pulse")
        self.assertTrue(self.db.delete_playlist(pl_id, owner_id=10))

    def test_licensed_library_seeded(self) -> None:
        cats = self.db.list_library_categories()
        self.assertIn("electronic", cats)
        matches = self.db.search_library(query="Obsidian")
        self.assertEqual(len(matches), 1)

    def test_stats_and_secret_masking(self) -> None:
        self.db.upsert_user(1, "u1", "User 1")
        self.db.upsert_group(-1001, "AVIX Lounge")
        self.db.log_search(1, -1001, "test", "text", "deezer", 3)
        self.db.log_play(1, -1001, {"track_id": "d1", "title": "Song", "artist": "Art", "source": "deezer"})
        stats = self.db.get_stats()
        self.assertEqual(stats["users"], 1)
        self.assertEqual(stats["groups"], 1)
        self.assertEqual(stats["searches"], 1)
        self.assertEqual(stats["plays"], 1)

        masked = mask_secret("Error with token 123456:ABCDEF_SECRET", "123456:ABCDEF_SECRET")
        self.assertNotIn("ABCDEF_SECRET", masked)
        self.assertIn("[REDACTED]", masked)

    def test_url_parser_and_ssrf_blocking(self) -> None:
        sp = parse_music_url("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC")
        self.assertTrue(sp.valid)
        self.assertEqual(sp.platform, "Spotify")
        self.assertFalse(sp.supports_direct_stream)

        dz = parse_music_url("https://www.deezer.com/track/3135556")
        self.assertTrue(dz.valid)
        self.assertEqual(dz.platform, "Deezer")
        self.assertTrue(dz.supports_direct_stream)

        yt = parse_music_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
        self.assertTrue(yt.valid)
        self.assertEqual(yt.platform, "YouTube")
        self.assertFalse(yt.supports_direct_stream)

        # Invalid & unsafe SSRF attempts must be blocked
        self.assertFalse(parse_music_url("http://127.0.0.1/secret").valid)
        self.assertFalse(parse_music_url("http://localhost:8080/admin").valid)
        self.assertFalse(parse_music_url("http://169.254.169.254/latest/meta-data/").valid)
        self.assertFalse(parse_music_url("javascript:alert(1)").valid)
        self.assertFalse(parse_music_url("not a url").valid)

    def test_playback_queue_controls(self) -> None:
        t1 = Track("1", "Track One", "Artist A", 120, "itunes")
        t2 = Track("2", "Track Two", "Artist B", 200, "deezer")
        t3 = Track("3", "Track Three", "Artist C", 150, "jamendo")

        chat = 777
        self.player.play_now(chat, t1)
        self.assertEqual(self.player.get(chat).status_label(), "PLAYING")
        self.player.enqueue(chat, t2)
        self.player.enqueue(chat, t3)
        self.assertEqual(len(self.player.get(chat).queue), 2)

        self.assertTrue(self.player.pause(chat))
        self.assertEqual(self.player.get(chat).status_label(), "PAUSED")
        self.assertTrue(self.player.resume(chat))
        self.assertEqual(self.player.get(chat).status_label(), "PLAYING")

        self.assertEqual(self.player.set_volume(chat, 150), 100)
        self.assertEqual(self.player.set_volume(chat, -20), 0)

        nxt = self.player.skip(chat)
        self.assertIsNotNone(nxt)
        self.assertEqual(nxt.track_id, "2")

        prev = self.player.previous(chat)
        self.assertIsNotNone(prev)
        self.assertEqual(prev.track_id, "1")

        self.assertTrue(self.player.toggle_shuffle(chat))
        self.assertEqual(self.player.cycle_repeat(chat), "all")
        self.assertEqual(self.player.cycle_repeat(chat), "one")
        self.assertEqual(self.player.cycle_repeat(chat), "off")

        self.assertEqual(self.player.clear_queue(chat), 2)
        self.player.stop(chat)
        self.assertIsNone(self.player.get(chat).current)

    def test_card_caption_and_i18n(self) -> None:
        bar = build_text_progress_bar(60, 120, length=10)
        self.assertEqual(len(bar), 10)
        self.assertEqual(format_duration(125), "02:05")
        caption = format_now_playing_caption("Midnight", "AVIX", 30, 180, "deezer", "PLAYING")
        self.assertIn("AVIX MUSIC", caption)
        self.assertIn("ONE WORLD. ENDLESS POSSIBILITIES.", caption)
        self.assertIn("أهلاً بك في AVIX MUSIC", t("ar", "welcome_default"))
        self.assertIn("Welcome to AVIX MUSIC", t("en", "welcome_default"))

    def test_voice_chat_honest_status(self) -> None:
        cfg = Config(voice_chat_enabled=False)
        status = VoiceChatBridge(cfg).check_status()
        self.assertFalse(status.available)
        self.assertIn("disabled", status.message.lower())


if __name__ == "__main__":
    unittest.main(verbosity=2)
