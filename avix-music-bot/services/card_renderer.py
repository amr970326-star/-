"""AVIX MUSIC — Fixed-Identity Now Playing Card Renderer.

Design rules:
- Luxury matte obsidian black background (#070709)
- Chrome silver typography (#E5E7EB / #9CA3AF)
- Precision crimson red accents (#DC2626)
- ALWAYS embeds the official fixed AVIX MUSIC emblem/artwork (NEVER swaps per album cover)
- Only dynamic text (title, artist, current time, duration, progress bar, state) changes
"""

from __future__ import annotations

import io
from pathlib import Path
from typing import Optional

from services.music_search import format_duration

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    Image = None  # type: ignore

try:
    import arabic_reshaper
    from bidi.algorithm import get_display

    def _shape_text(text: str) -> str:
        return get_display(arabic_reshaper.reshape(text))

except ImportError:
    def _shape_text(text: str) -> str:
        return text


def build_text_progress_bar(elapsed: int, total: int, length: int = 16) -> str:
    if total <= 0:
        return "─" * length
    ratio = max(0.0, min(1.0, elapsed / total))
    filled = int(round(ratio * (length - 1)))
    return ("━" * filled) + "●" + ("─" * max(0, length - 1 - filled))


def _escape_md(text: str) -> str:
    value = str(text or "")
    for ch in ("\\", "*", "_", "`", "["):
        value = value.replace(ch, f"\\{ch}")
    return value


def format_now_playing_caption(
    title: str,
    artist: str,
    elapsed: int,
    duration: int,
    source: str,
    status: str = "PLAYING",
    bot_name: str = "AVIX MUSIC",
) -> str:
    bar = build_text_progress_bar(elapsed, duration, length=18)
    status_label = {
        "PLAYING": "▶ قيد التشغيل",
        "PAUSED": "⏸ متوقف مؤقتاً",
        "STOPPED": "⏹ متوقف",
    }.get(status.upper(), status)
    return (
        f"*{_escape_md(bot_name)}*\n"
        f"━━━━━━━━━━━━━━━━━━\n"
        f"*{_escape_md(title)}*\n"
        f"{_escape_md(artist)}\n\n"
        f"`{bar}`\n"
        f"`{format_duration(elapsed)} / {format_duration(duration)}` · {_escape_md(source.upper())}\n"
        f"{status_label}\n"
        f"_ONE WORLD. ENDLESS POSSIBILITIES._"
    )


def _load_font(size: int, bold: bool = False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def render_now_playing_card(
    title: str,
    artist: str,
    elapsed: int,
    duration: int,
    source: str,
    status: str = "PLAYING",
    bot_name: str = "AVIX MUSIC",
    fixed_image_path: Optional[Path] = None,
) -> Optional[io.BytesIO]:
    """Render a 1080x520 PNG card with the FIXED AVIX official artwork."""
    if Image is None:
        return None

    width, height = 1080, 520
    card = Image.new("RGB", (width, height), (7, 7, 9))
    draw = ImageDraw.Draw(card)

    # Subtle outer chrome frame & crimson top precision line
    draw.rectangle([16, 16, width - 17, height - 17], outline=(42, 44, 52), width=2)
    draw.rectangle([16, 16, width - 17, 20], fill=(220, 38, 38))

    # Fixed official AVIX artwork square on the left (NEVER changes per track)
    art_size = 360
    art_x, art_y = 56, 80
    art_frame = Image.new("RGB", (art_size, art_size), (14, 15, 19))
    if fixed_image_path and Path(fixed_image_path).exists():
        try:
            loaded = Image.open(fixed_image_path).convert("RGB")
            loaded = loaded.resize((art_size, art_size), Image.Resampling.LANCZOS)
            art_frame = loaded
        except Exception:
            pass
    card.paste(art_frame, (art_x, art_y))
    draw.rectangle([art_x - 2, art_y - 2, art_x + art_size + 1, art_y + art_size + 1], outline=(75, 79, 90), width=2)

    # Right column metadata
    tx = 460
    font_brand = _load_font(26, bold=True)
    font_title = _load_font(42, bold=True)
    font_artist = _load_font(28, bold=False)
    font_meta = _load_font(22, bold=False)
    font_tagline = _load_font(16, bold=False)

    draw.text((tx, 84), bot_name.upper(), fill=(220, 38, 38), font=font_brand)
    draw.text((tx, 122), f"{status.upper()}  ·  {source.upper()}", fill=(156, 163, 175), font=font_meta)

    safe_title = _shape_text((title or "Untitled")[:30])
    safe_artist = _shape_text((artist or "Unknown Artist")[:38])

    draw.text((tx, 195), safe_title, fill=(242, 243, 247), font=font_title)
    draw.text((tx, 255), safe_artist, fill=(180, 185, 196), font=font_artist)

    # Progress bar track
    bar_x = tx
    bar_y = 352
    bar_w = width - tx - 64
    bar_h = 10
    draw.rounded_rectangle([bar_x, bar_y, bar_x + bar_w, bar_y + bar_h], radius=5, fill=(39, 41, 49))

    ratio = max(0.0, min(1.0, (elapsed / duration) if duration > 0 else 0.0))
    fill_w = max(8, int(bar_w * ratio)) if ratio > 0 else 0
    if fill_w > 0:
        draw.rounded_rectangle([bar_x, bar_y, bar_x + fill_w, bar_y + bar_h], radius=5, fill=(220, 38, 38))
        knob_x = bar_x + fill_w
        draw.ellipse([knob_x - 8, bar_y - 3, knob_x + 8, bar_y + bar_h + 3], fill=(242, 243, 247), outline=(220, 38, 38), width=2)

    draw.text((bar_x, 380), format_duration(elapsed), fill=(229, 231, 235), font=font_meta)
    total_str = format_duration(duration)
    draw.text((bar_x + bar_w - 72, 380), total_str, fill=(156, 163, 175), font=font_meta)

    draw.text((tx, 444), "ONE WORLD. ENDLESS POSSIBILITIES.", fill=(110, 114, 126), font=font_tagline)

    buf = io.BytesIO()
    card.save(buf, format="PNG")
    buf.seek(0)
    return buf
