"""AVIX MUSIC — Arabic & English localization module."""

from __future__ import annotations

from typing import Dict

TEXTS: Dict[str, Dict[str, str]] = {
    "ar": {
        "brand": "AVIX MUSIC",
        "tagline": "ONE WORLD. ENDLESS POSSIBILITIES.",
        "welcome_default": (
            "أهلاً بك في AVIX MUSIC\n\n"
            "عالم الموسيقى بين يديك.\n\n"
            "اختر الطريقة التي تناسبك للاستماع."
        ),
        "menu_search": "البحث عن أغنية",
        "menu_url": "البحث باستخدام رابط",
        "menu_library": "مكتبة الموسيقى",
        "menu_playlists": "قائمة التشغيل",
        "menu_favorites": "المفضلة",
        "menu_help": "المساعدة",
        "menu_settings": "الإعدادات",
        "btn_back": "العودة",
        "btn_home": "القائمة الرئيسية",
        "btn_prev": "السابق",
        "btn_next": "التالي",
        "btn_play": "تشغيل",
        "btn_pause": "إيقاف مؤقت",
        "btn_resume": "استكمال",
        "btn_replay": "إعادة",
        "btn_stop": "إيقاف",
        "btn_shuffle": "عشوائي",
        "btn_repeat": "تكرار",
        "btn_queue": "قائمة الانتظار",
        "btn_clear_queue": "مسح القائمة",
        "btn_fav_add": "إضافة للمفضلة",
        "btn_fav_remove": "حذف من المفضلة",
        "btn_official_source": "فتح المصدر الرسمي",
        "prompt_search": "أرسل الآن اسم الأغنية أو الفنان للبحث عبر المصادر الرسمية (مثال: /search اسم الأغنية).",
        "prompt_url": "أرسل الآن رابطاً موسيقياً (Spotify, Apple Music, Deezer, SoundCloud, Jamendo, YouTube) للتحقق منه.",
        "no_results": "لم يتم العثور على نتائج مطابقة. جرّب كلمة بحث أخرى أو تحقق من الرابط.",
        "invalid_url": "الرابط غير صالح أو غير آمن. يرجى إرسال رابط http أو https من منصة موسيقية معروفة.",
        "banned": "عذراً، تم تقييد وصولك إلى هذا البوت من قبل الإدارة.",
        "admin_only": "هذا القسم مخصص للمديرين المصرح لهم فقط.",
        "dj_only": "التحكم بالتشغيل داخل هذه المجموعة مقتصر على المديرين وقائمة DJ المعتمدة.",
        "queue_empty": "قائمة الانتظار فارغة حالياً.",
        "queue_cleared": "تم مسح قائمة الانتظار بنجاح.",
        "fav_empty": "لا توجد أغاني في المفضلة بعد.",
        "fav_added": "تمت إضافة الأغنية إلى المفضلة.",
        "fav_removed": "تمت إزالة الأغنية من المفضلة.",
        "lang_switched": "تم تغيير اللغة إلى العربية.",
        "botfather_note": (
            "تغيير اسم المستخدم (@username) لا يسمح به Telegram Bot API مباشرةً.\n"
            "الخطوات الرسمية:\n"
            "1. افتح @BotFather على Telegram.\n"
            "2. أرسل /mybots ثم اختر بوت AVIX MUSIC.\n"
            "3. لتحديث الاسم أو الصورة أو الوصف استخدم Edit Bot.\n"
            "4. لتغيير @username افتح Bot Settings أو أنشئ بوتاً جديداً بـ /newbot."
        ),
        "help_text": (
            "دليل استخدام AVIX MUSIC\n\n"
            "طرق البحث:\n"
            "• البحث باسم الأغنية عبر iTunes وDeezer وJamendo والمكتبة المرخصة.\n"
            "• إرسال رابط موسيقي للتحقق من المنصة وفتح المصدر الرسمي.\n"
            "• تصفح مكتبة الأعمال المرخصة وقوائم التشغيل.\n\n"
            "الأوامر الأساسية:\n"
            "/start — القائمة الرئيسية\n"
            "/search <اسم> — البحث عن أغنية\n"
            "/play <اسم أو رابط> — تشغيل أو إضافة للانتظار\n"
            "/pause — إيقاف مؤقت\n"
            "/resume — استكمال التشغيل\n"
            "/skip — الأغنية التالية\n"
            "/previous — الأغنية السابقة\n"
            "/queue — قائمة الانتظار\n"
            "/stop — إيقاف التشغيل\n"
            "/favorites — المفضلة\n"
            "/settings — الإعدادات واللغة\n"
            "/admin — لوحة تحكم المدير\n"
            "/about — حول AVIX MUSIC"
        ),
        "about_text": (
            "AVIX MUSIC\n"
            "ONE WORLD. ENDLESS POSSIBILITIES.\n\n"
            "بوت موسيقى احترافي على Telegram يلتزم بالواجهات الرسمية والمصادر المرخصة، "
            "ولا يستخدم تنزيلاً غير مصرح به من YouTube."
        ),
        "unsupported_stream": (
            "هذه المنصة لا تسمح بالبث المباشر داخل Telegram عبر API رسمي. "
            "يمكنك فتح المصدر الرسمي من الزر أدناه."
        ),
        "voice_chat_unavailable": (
            "البث المباشر داخل المحادثة الصوتية غير مفعّل في هذا التشغيل. "
            "لتفعيله اضبط VOICE_CHAT_ENABLED=true وبيانات المساعد الرسمية وFFmpeg في ملف .env."
        ),
    },
    "en": {
        "brand": "AVIX MUSIC",
        "tagline": "ONE WORLD. ENDLESS POSSIBILITIES.",
        "welcome_default": (
            "Welcome to AVIX MUSIC\n\n"
            "The world of music in your hands.\n\n"
            "Choose how you would like to listen."
        ),
        "menu_search": "Search Song",
        "menu_url": "Search by Link",
        "menu_library": "Music Library",
        "menu_playlists": "Playlists",
        "menu_favorites": "Favorites",
        "menu_help": "Help",
        "menu_settings": "Settings",
        "btn_back": "Back",
        "btn_home": "Main Menu",
        "btn_prev": "Previous",
        "btn_next": "Next",
        "btn_play": "Play",
        "btn_pause": "Pause",
        "btn_resume": "Resume",
        "btn_replay": "Replay",
        "btn_stop": "Stop",
        "btn_shuffle": "Shuffle",
        "btn_repeat": "Repeat",
        "btn_queue": "Queue",
        "btn_clear_queue": "Clear Queue",
        "btn_fav_add": "Add Favorite",
        "btn_fav_remove": "Remove Favorite",
        "btn_official_source": "Open Official Source",
        "prompt_search": "Send a song or artist name to search official sources (e.g. /search song name).",
        "prompt_url": "Send a music link (Spotify, Apple Music, Deezer, SoundCloud, Jamendo, YouTube) to validate it.",
        "no_results": "No matching tracks found. Try another keyword or verify your link.",
        "invalid_url": "Invalid or unsafe URL. Please send an http/https link from a supported music platform.",
        "banned": "Access denied. Your account has been restricted by an administrator.",
        "admin_only": "This panel is restricted to authorized administrators only.",
        "dj_only": "Playback controls in this group are restricted to admins and approved DJs.",
        "queue_empty": "The playback queue is currently empty.",
        "queue_cleared": "Playback queue cleared.",
        "fav_empty": "You have no saved favorites yet.",
        "fav_added": "Track saved to favorites.",
        "fav_removed": "Track removed from favorites.",
        "lang_switched": "Language switched to English.",
        "botfather_note": (
            "Telegram Bot API does not allow changing @username programmatically.\n"
            "Official steps:\n"
            "1. Open @BotFather in Telegram.\n"
            "2. Send /mybots and select AVIX MUSIC.\n"
            "3. Use Edit Bot for name, photo, and description.\n"
            "4. To change @username, use Bot Settings or create a new bot via /newbot."
        ),
        "help_text": (
            "AVIX MUSIC Guide\n\n"
            "Discovery modes:\n"
            "• Search by song name across iTunes, Deezer, Jamendo, and the licensed library.\n"
            "• Paste a music link to detect the platform and open its official source.\n"
            "• Browse the licensed catalog and manage playlists.\n\n"
            "Commands:\n"
            "/start — Main menu\n"
            "/search <query> — Search tracks\n"
            "/play <query or url> — Play or enqueue\n"
            "/pause — Pause playback\n"
            "/resume — Resume playback\n"
            "/skip — Next track\n"
            "/previous — Previous track\n"
            "/queue — Show queue\n"
            "/stop — Stop playback\n"
            "/favorites — Saved favorites\n"
            "/settings — Settings & language\n"
            "/admin — Admin dashboard\n"
            "/about — About AVIX MUSIC"
        ),
        "about_text": (
            "AVIX MUSIC\n"
            "ONE WORLD. ENDLESS POSSIBILITIES.\n\n"
            "A professional Telegram music bot built strictly on official APIs and licensed audio sources, "
            "with zero unauthorized YouTube scraping."
        ),
        "unsupported_stream": (
            "This platform does not permit direct streaming inside Telegram via official APIs. "
            "Use the button below to open the official source."
        ),
        "voice_chat_unavailable": (
            "Group voice chat streaming is not active in this runtime. "
            "Configure VOICE_CHAT_ENABLED=true, MTProto assistant credentials, and FFmpeg in .env to enable it."
        ),
    },
}


def t(lang: str, key: str) -> str:
    locale = lang if lang in TEXTS else "ar"
    return TEXTS[locale].get(key, TEXTS["en"].get(key, key))
