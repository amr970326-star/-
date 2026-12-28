"""AVIX MUSIC — Telegram Inline Keyboard builders."""

from __future__ import annotations

from typing import List, Optional

try:
    from telegram import InlineKeyboardButton, InlineKeyboardMarkup
except ImportError:
    InlineKeyboardButton = object  # type: ignore
    InlineKeyboardMarkup = object  # type: ignore

from i18n import t
from services.music_search import Track
from services.player import ChatPlayerState


def main_menu_keyboard(lang: str = "ar", is_admin: bool = False) -> InlineKeyboardMarkup:
    rows = [
        [
            InlineKeyboardButton(t(lang, "menu_search"), callback_data="menu:search"),
            InlineKeyboardButton(t(lang, "menu_url"), callback_data="menu:url"),
        ],
        [
            InlineKeyboardButton(t(lang, "menu_library"), callback_data="menu:library"),
            InlineKeyboardButton(t(lang, "menu_playlists"), callback_data="menu:playlists"),
        ],
        [
            InlineKeyboardButton(t(lang, "menu_favorites"), callback_data="menu:favorites"),
            InlineKeyboardButton(t(lang, "menu_help"), callback_data="menu:help"),
        ],
        [
            InlineKeyboardButton(t(lang, "menu_settings"), callback_data="menu:settings"),
        ],
    ]
    if is_admin:
        rows.append([InlineKeyboardButton("لوحة المدير / Admin", callback_data="admin:home")])
    return InlineKeyboardMarkup(rows)


def player_controls_keyboard(
    state: ChatPlayerState,
    lang: str = "ar",
    source_url: str = "",
    is_favorite: bool = False,
) -> InlineKeyboardMarkup:
    toggle_label = t(lang, "btn_resume") if state.is_paused else t(lang, "btn_pause")
    toggle_action = "player:resume" if state.is_paused else "player:pause"
    shuffle_label = f"{'✓ ' if state.shuffle else ''}{t(lang, 'btn_shuffle')}"
    repeat_label = f"{t(lang, 'btn_repeat')}: {state.repeat_mode.upper()}"
    fav_label = t(lang, "btn_fav_remove") if is_favorite else t(lang, "btn_fav_add")

    rows = [
        [
            InlineKeyboardButton(t(lang, "btn_prev"), callback_data="player:prev"),
            InlineKeyboardButton(toggle_label, callback_data=toggle_action),
            InlineKeyboardButton(t(lang, "btn_next"), callback_data="player:next"),
        ],
        [
            InlineKeyboardButton(t(lang, "btn_replay"), callback_data="player:replay"),
            InlineKeyboardButton(t(lang, "btn_stop"), callback_data="player:stop"),
            InlineKeyboardButton(fav_label, callback_data="player:fav"),
        ],
        [
            InlineKeyboardButton(shuffle_label, callback_data="player:shuffle"),
            InlineKeyboardButton(repeat_label, callback_data="player:repeat"),
            InlineKeyboardButton(t(lang, "btn_queue"), callback_data="player:queue"),
        ],
    ]
    if source_url and source_url.startswith(("http://", "https://")):
        rows.append([InlineKeyboardButton(t(lang, "btn_official_source"), url=source_url)])
    rows.append([InlineKeyboardButton(t(lang, "btn_home"), callback_data="menu:home")])
    return InlineKeyboardMarkup(rows)


def search_results_keyboard(tracks: List[Track], lang: str = "ar") -> InlineKeyboardMarkup:
    rows = []
    for idx, track in enumerate(tracks[:6]):
        short = f"{track.title[:24]} — {track.artist[:16]}"
        rows.append([InlineKeyboardButton(short, callback_data=f"play_idx:{idx}")])
    rows.append([InlineKeyboardButton(t(lang, "btn_home"), callback_data="menu:home")])
    return InlineKeyboardMarkup(rows)


def queue_keyboard(queue_len: int, lang: str = "ar") -> InlineKeyboardMarkup:
    rows = []
    if queue_len > 0:
        rows.append([InlineKeyboardButton(t(lang, "btn_clear_queue"), callback_data="queue:clear")])
    rows.append([InlineKeyboardButton(t(lang, "btn_home"), callback_data="menu:home")])
    return InlineKeyboardMarkup(rows)


def library_categories_keyboard(categories: List[str], lang: str = "ar") -> InlineKeyboardMarkup:
    rows = []
    all_cats = ["all"] + categories
    for i in range(0, len(all_cats), 2):
        chunk = all_cats[i : i + 2]
        rows.append(
            [InlineKeyboardButton(cat.title(), callback_data=f"lib_cat:{cat}") for cat in chunk]
        )
    rows.append([InlineKeyboardButton(t(lang, "btn_home"), callback_data="menu:home")])
    return InlineKeyboardMarkup(rows)


def settings_keyboard(lang: str = "ar") -> InlineKeyboardMarkup:
    next_lang = "en" if lang == "ar" else "ar"
    label = "Switch to English" if lang == "ar" else "التبديل إلى العربية"
    return InlineKeyboardMarkup(
        [
            [InlineKeyboardButton(label, callback_data=f"settings:lang:{next_lang}")],
            [InlineKeyboardButton(t(lang, "btn_home"), callback_data="menu:home")],
        ]
    )


def admin_keyboard(lang: str = "ar") -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton("الإحصائيات / Stats", callback_data="admin:stats"),
                InlineKeyboardButton("المستخدمون / Users", callback_data="admin:users"),
            ],
            [
                InlineKeyboardButton("المصادر / Sources", callback_data="admin:sources"),
                InlineKeyboardButton("الهوية / Identity", callback_data="admin:identity"),
            ],
            [
                InlineKeyboardButton("السجل / Logs", callback_data="admin:logs"),
                InlineKeyboardButton("BotFather @username", callback_data="admin:botfather"),
            ],
            [InlineKeyboardButton(t(lang, "btn_home"), callback_data="menu:home")],
        ]
    )


def official_link_keyboard(url: str, lang: str = "ar", back_cb: Optional[str] = "menu:home") -> InlineKeyboardMarkup:
    rows = []
    if url.startswith(("http://", "https://")):
        rows.append([InlineKeyboardButton(t(lang, "btn_official_source"), url=url)])
    if back_cb:
        rows.append([InlineKeyboardButton(t(lang, "btn_home"), callback_data=back_cb)])
    return InlineKeyboardMarkup(rows)
