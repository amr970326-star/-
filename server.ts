import express, { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import JSZip from 'jszip';
import 'dotenv/config';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BOT_DIR = path.resolve(__dirname, 'avix-music-bot');
const DIST_DIR = path.resolve(__dirname, 'dist');
const DATA_DIR = path.resolve(__dirname, 'data');
const STATE_FILE = path.resolve(DATA_DIR, 'preview_state.json');
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

fs.mkdirSync(DATA_DIR, { recursive: true });

interface TrackRecord {
  track_id: string;
  title: string;
  artist: string;
  duration: number;
  source: string;
  source_url: string;
  audio_url: string;
  album?: string;
  license?: string;
  category?: string;
  is_preview?: boolean;
}

interface PreviewUser {
  user_id: number;
  username: string;
  full_name: string;
  role: 'super_admin' | 'admin' | 'user';
  language: 'ar' | 'en';
  is_banned: boolean;
  joined_at: string;
}

interface AuditLog {
  id: number;
  level: 'INFO' | 'WARNING' | 'ERROR';
  module: string;
  message: string;
  created_at: string;
}

interface PreviewPlaylist {
  id: number;
  name: string;
  description: string;
  tracks: TrackRecord[];
  created_at: string;
}

interface PreviewState {
  settings: {
    bot_display_name: string;
    bot_tagline: string;
    bot_description: string;
    bot_username_target: string;
    welcome_message_ar: string;
    welcome_message_en: string;
    source_itunes_enabled: boolean;
    source_deezer_enabled: boolean;
    source_jamendo_enabled: boolean;
    source_library_enabled: boolean;
    default_language: 'ar' | 'en';
  };
  stats: {
    groups_connected: number;
    searches_count: number;
    plays_count: number;
  };
  users: PreviewUser[];
  favorites: TrackRecord[];
  playlists: PreviewPlaylist[];
  library: TrackRecord[];
  logs: AuditLog[];
}

const DEFAULT_STATE: PreviewState = {
  settings: {
    bot_display_name: 'AVIX MUSIC',
    bot_tagline: 'ONE WORLD. ENDLESS POSSIBILITIES.',
    bot_description:
      'منصة موسيقية احترافية على Telegram للبحث القانوني، قوائم التشغيل، والمكتبة المرخصة.',
    bot_username_target: 'AvixMusicOfficialBot',
    welcome_message_ar:
      'أهلاً بك في AVIX MUSIC\n\nعالم الموسيقى بين يديك.\n\nاختر الطريقة التي تناسبك للاستماع.',
    welcome_message_en:
      'Welcome to AVIX MUSIC\n\nThe world of music in your hands.\n\nChoose how you would like to listen.',
    source_itunes_enabled: true,
    source_deezer_enabled: true,
    source_jamendo_enabled: true,
    source_library_enabled: true,
    default_language: 'ar',
  },
  stats: {
    groups_connected: 1,
    searches_count: 0,
    plays_count: 0,
  },
  users: [
    {
      user_id: 100001,
      username: 'avix_owner',
      full_name: 'AVIX Owner (Admin)',
      role: 'super_admin',
      language: 'ar',
      is_banned: false,
      joined_at: new Date().toISOString().slice(0, 10),
    },
    {
      user_id: 100002,
      username: 'studio_guest',
      full_name: 'Guest Listener',
      role: 'user',
      language: 'ar',
      is_banned: false,
      joined_at: new Date().toISOString().slice(0, 10),
    },
  ],
  favorites: [],
  playlists: [
    {
      id: 1,
      name: 'AVIX Reference Picks',
      description: 'Official licensed catalog entries (replace with your Jamendo or owned tracks)',
      tracks: [],
      created_at: new Date().toISOString().slice(0, 10),
    },
  ],
  library: [
    {
      track_id: 'lib-obsidian-pulse',
      title: 'Obsidian Pulse',
      artist: 'AVIX Sound Lab (Reference)',
      category: 'electronic',
      duration: 198,
      source: 'library',
      source_url: 'https://www.jamendo.com/search?qs=electronic',
      audio_url: '',
      license: 'CC BY 4.0 — Official Source Directory',
      is_preview: false,
    },
    {
      track_id: 'lib-silver-horizon',
      title: 'Silver Horizon',
      artist: 'Studio Acoustic Archive',
      category: 'ambient',
      duration: 242,
      source: 'library',
      source_url: 'https://freemusicarchive.org/genre/Ambient/',
      audio_url: '',
      license: 'CC0 1.0 — Public Domain Reference',
      is_preview: false,
    },
    {
      track_id: 'lib-desert-echoes',
      title: 'Desert Echoes',
      artist: 'World Fusion Collective',
      category: 'arabic',
      duration: 214,
      source: 'library',
      source_url: 'https://www.jamendo.com/search?qs=arabic',
      audio_url: '',
      license: 'CC BY-NC 4.0 — Official Source Directory',
      is_preview: false,
    },
    {
      track_id: 'lib-midnight-drive',
      title: 'Midnight Drive',
      artist: 'Nocturne Instrumentals',
      category: 'lofi',
      duration: 175,
      source: 'library',
      source_url: 'https://www.jamendo.com/search?qs=lofi',
      audio_url: '',
      license: 'CC BY 4.0 — Official Source Directory',
      is_preview: false,
    },
    {
      track_id: 'lib-crimson-tempo',
      title: 'Crimson Tempo',
      artist: 'Kinetic Beats Project',
      category: 'focus',
      duration: 186,
      source: 'library',
      source_url: 'https://www.jamendo.com/search?qs=instrumental',
      audio_url: '',
      license: 'CC BY 4.0 — Official Source Directory',
      is_preview: false,
    },
  ],
  logs: [
    {
      id: 1,
      level: 'INFO',
      module: 'bootstrap',
      message: 'AVIX MUSIC Control Center initialized (zero secrets stored in preview state).',
      created_at: new Date().toISOString(),
    },
  ],
};

function loadState(): PreviewState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8')) as Partial<PreviewState>;
      return {
        ...DEFAULT_STATE,
        ...parsed,
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
        stats: { ...DEFAULT_STATE.stats, ...(parsed.stats || {}) },
      };
    }
  } catch {
    // Fallback to clean defaults if state file is corrupted
  }
  return structuredClone(DEFAULT_STATE);
}

function saveState(state: PreviewState): void {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

function appendLog(
  state: PreviewState,
  level: AuditLog['level'],
  moduleName: string,
  message: string,
): void {
  const nextId = state.logs.length > 0 ? Math.max(...state.logs.map((l) => l.id)) + 1 : 1;
  state.logs.unshift({
    id: nextId,
    level,
    module: moduleName.slice(0, 48),
    message: message.slice(0, 300),
    created_at: new Date().toISOString(),
  });
  state.logs = state.logs.slice(0, 60);
}

const IGNORED_NAMES = new Set(['__pycache__', '.venv', 'data', '.env']);

function walkBotFiles(dir: string, base: string): Array<{ path: string; size: number; binary: boolean }> {
  const results: Array<{ path: string; size: number; binary: boolean }> = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_NAMES.has(entry.name) || entry.name.endsWith('.pyc') || entry.name.endsWith('.db')) {
      continue;
    }
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      results.push(...walkBotFiles(full, base));
    } else if (entry.isFile()) {
      const stat = fs.statSync(full);
      const isBinary = /\.(jpg|jpeg|png|gif|webp|ico)$/i.test(entry.name);
      results.push({ path: rel, size: stat.size, binary: isBinary });
    }
  }
  return results.sort((a, b) => a.path.localeCompare(b.path));
}

function resolveSafeBotPath(relPath: string): string | null {
  const cleaned = String(relPath || '').replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('\0')) return null;
  const resolved = path.resolve(BOT_DIR, cleaned);
  if (!resolved.startsWith(BOT_DIR + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return null;
  }
  return resolved;
}

const PLATFORM_RULES: Array<{ name: string; regex: RegExp; supportsDirectStream: boolean }> = [
  { name: 'Spotify', regex: /(^|\.)open\.spotify\.com$/i, supportsDirectStream: false },
  { name: 'Apple Music', regex: /(^|\.)music\.apple\.com$/i, supportsDirectStream: false },
  { name: 'Deezer', regex: /(^|\.)(deezer\.com|deezer\.page\.link)$/i, supportsDirectStream: true },
  { name: 'SoundCloud', regex: /(^|\.)(soundcloud\.com|on\.soundcloud\.com)$/i, supportsDirectStream: false },
  { name: 'Jamendo', regex: /(^|\.)jamendo\.com$/i, supportsDirectStream: true },
  { name: 'YouTube Music', regex: /(^|\.)music\.youtube\.com$/i, supportsDirectStream: false },
  { name: 'YouTube', regex: /(^|\.)(youtube\.com|youtu\.be)$/i, supportsDirectStream: false },
  { name: 'Anghami', regex: /(^|\.)(anghami\.com|play\.anghami\.com)$/i, supportsDirectStream: false },
  { name: 'Tidal', regex: /(^|\.)tidal\.com$/i, supportsDirectStream: false },
];

function isPrivateOrLocalHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || h === 'localhost' || h === 'localhost.localdomain' || h === '::1') return true;
  if (h.endsWith('.local') || h.endsWith('.internal')) return true;
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

function parseMusicUrl(rawUrl: string) {
  const candidate = String(rawUrl || '').trim();
  if (!candidate || candidate.length > 1000) {
    return { valid: false, platform: 'unknown', url: '', item_type: 'invalid', item_id: '', supports_direct_stream: false, reason: 'empty_or_too_long' };
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, platform: 'unknown', url: '', item_type: 'invalid', item_id: '', supports_direct_stream: false, reason: 'invalid_url_format' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, platform: 'unknown', url: '', item_type: 'invalid', item_id: '', supports_direct_stream: false, reason: 'unsupported_scheme' };
  }
  if (isPrivateOrLocalHost(parsed.hostname)) {
    return { valid: false, platform: 'unknown', url: '', item_type: 'blocked', item_id: '', supports_direct_stream: false, reason: 'unsafe_host_blocked' };
  }
  for (const rule of PLATFORM_RULES) {
    if (rule.regex.test(parsed.hostname)) {
      const parts = parsed.pathname.split('/').filter(Boolean);
      const item_id = parts.length > 0 ? parts[parts.length - 1] : '';
      const item_type = parts.length >= 2 ? parts[parts.length - 2] : 'page';
      return {
        valid: true,
        platform: rule.name,
        url: parsed.toString(),
        item_type,
        item_id,
        supports_direct_stream: rule.supportsDirectStream,
        reason: rule.supportsDirectStream
          ? 'official_api_or_preview'
          : 'official_link_only_no_direct_extraction',
      };
    }
  }
  return {
    valid: false,
    platform: 'unsupported',
    url: parsed.toString(),
    item_type: 'unknown',
    item_id: '',
    supports_direct_stream: false,
    reason: 'unrecognized_music_platform',
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // ── Project Explorer & Real ZIP Export ────────────────────────────────
  app.get('/api/project/files', (_req: Request, res: Response) => {
    const files = walkBotFiles(BOT_DIR, BOT_DIR);
    res.json({ root: 'avix-music-bot', files });
  });

  app.get('/api/project/file', (req: Request, res: Response) => {
    const relPath = String(req.query.path || '');
    const safePath = resolveSafeBotPath(relPath);
    if (!safePath) {
      res.status(404).json({ error: 'File not found or path denied' });
      return;
    }
    const isBinary = /\.(jpg|jpeg|png|gif|webp|ico)$/i.test(safePath);
    if (isBinary) {
      res.json({ path: relPath, binary: true, content: '[Binary image asset — included inside avix-music-bot.zip]' });
      return;
    }
    res.json({ path: relPath, binary: false, content: fs.readFileSync(safePath, 'utf-8') });
  });

  app.get('/api/project/download', async (_req: Request, res: Response) => {
    try {
      const zip = new JSZip();
      const folder = zip.folder('avix-music-bot');
      const files = walkBotFiles(BOT_DIR, BOT_DIR);
      for (const f of files) {
        const safePath = resolveSafeBotPath(f.path);
        if (safePath && folder) {
          folder.file(f.path, fs.readFileSync(safePath));
        }
      }
      const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="avix-music-bot.zip"');
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: 'Failed to package ZIP archive', detail: String(err) });
    }
  });

  // ── Live Python Test Suite Runner (no shell interpolation) ────────────
  app.post('/api/project/run-tests', async (_req: Request, res: Response) => {
    const started = Date.now();
    try {
      const { stdout, stderr } = await execFileAsync(
        'python3',
        ['-m', 'unittest', 'avix-music-bot/tests/test_bot.py', '-v'],
        { cwd: __dirname, timeout: 15000 },
      );
      const state = loadState();
      appendLog(state, 'INFO', 'tests', 'Executed automated Python unittest suite successfully.');
      saveState(state);
      res.json({
        passed: true,
        durationMs: Date.now() - started,
        output: `${stdout || ''}${stderr || ''}`.trim(),
      });
    } catch (err: any) {
      res.json({
        passed: false,
        durationMs: Date.now() - started,
        output: `${err?.stdout || ''}${err?.stderr || err?.message || 'Test run failed'}`.trim(),
      });
    }
  });

  // ── Honest Voice Chat / FFmpeg Diagnostics ────────────────────────────
  app.get('/api/voice/status', async (_req: Request, res: Response) => {
    let ffmpegInstalled = false;
    let ffmpegVersion = '';
    try {
      const { stdout } = await execFileAsync('ffmpeg', ['-version'], { timeout: 4000 });
      ffmpegInstalled = true;
      ffmpegVersion = stdout.split('\n')[0] || 'Installed';
    } catch {
      ffmpegInstalled = false;
    }
    res.json({
      ffmpegInstalled,
      ffmpegVersion,
      pytgcallsRequired: true,
      credentialsRequired: ['TELEGRAM_API_ID', 'TELEGRAM_API_HASH', 'ASSISTANT_SESSION_STRING'],
      noteAr:
        'البث داخل المحادثة الصوتية للمجموعات يحتاج إلى PyTgCalls وPyrogram وFFmpeg وحساب مساعد MTProto؛ واجهة Bot API العادية لا تبث صوتاً مباشراً في المحادثة الصوتية.',
      noteEn:
        'Group voice chat streaming requires PyTgCalls, Pyrogram, FFmpeg, and an MTProto assistant session; standard Telegram Bot API cannot stream directly into voice chats.',
    });
  });

  // ── Real Legal Music Search Proxy (iTunes + Deezer + Local Library) ───
  app.get('/api/music/search', async (req: Request, res: Response) => {
    const query = String(req.query.q || '').trim();
    const sourceFilter = String(req.query.source || 'all').toLowerCase();
    if (!query) {
      res.json({ query: '', results: [], warnings: [] });
      return;
    }

    const state = loadState();
    const results: TrackRecord[] = [];
    const warnings: string[] = [];

    if (state.settings.source_library_enabled && (sourceFilter === 'all' || sourceFilter === 'library')) {
      const qLower = query.toLowerCase();
      results.push(
        ...state.library.filter(
          (t) =>
            t.title.toLowerCase().includes(qLower) ||
            t.artist.toLowerCase().includes(qLower) ||
            (t.category || '').toLowerCase().includes(qLower),
        ),
      );
    }

    const tasks: Array<Promise<void>> = [];

    if (state.settings.source_deezer_enabled && (sourceFilter === 'all' || sourceFilter === 'deezer')) {
      tasks.push(
        (async () => {
          try {
            const url = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=6`;
            const payload = await fetchJsonWithTimeout(url);
            for (const item of payload?.data || []) {
              if (!item?.id) continue;
              results.push({
                track_id: `deezer-${item.id}`,
                title: String(item.title || 'Unknown Title'),
                artist: String(item.artist?.name || 'Unknown Artist'),
                duration: Number(item.duration || 0),
                source: 'deezer',
                source_url: String(item.link || ''),
                audio_url: String(item.preview || ''),
                album: String(item.album?.title || ''),
                license: 'Deezer Official Preview (30s)',
                is_preview: true,
              });
            }
          } catch (err) {
            warnings.push(`Deezer API unavailable: ${err instanceof Error ? err.message : 'network error'}`);
          }
        })(),
      );
    }

    if (state.settings.source_itunes_enabled && (sourceFilter === 'all' || sourceFilter === 'itunes')) {
      tasks.push(
        (async () => {
          try {
            const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=6`;
            const payload = await fetchJsonWithTimeout(url);
            for (const item of payload?.results || []) {
              if (!item?.trackId) continue;
              results.push({
                track_id: `itunes-${item.trackId}`,
                title: String(item.trackName || 'Unknown Title'),
                artist: String(item.artistName || 'Unknown Artist'),
                duration: Math.floor(Number(item.trackTimeMillis || 0) / 1000),
                source: 'itunes',
                source_url: String(item.trackViewUrl || ''),
                audio_url: String(item.previewUrl || ''),
                album: String(item.collectionName || ''),
                license: 'Apple iTunes Official Preview (30s)',
                is_preview: true,
              });
            }
          } catch (err) {
            warnings.push(`iTunes API unavailable: ${err instanceof Error ? err.message : 'network error'}`);
          }
        })(),
      );
    }

    await Promise.all(tasks);
    state.stats.searches_count += 1;
    appendLog(state, 'INFO', 'search', `Search "${query}" returned ${results.length} results.`);
    saveState(state);

    res.json({ query, results, warnings });
  });

  // ── SSRF-Safe URL Parser & Optional Deezer Resolution ─────────────────
  app.post('/api/music/parse-url', async (req: Request, res: Response) => {
    const rawUrl = String(req.body?.url || '').trim();
    const parsed = parseMusicUrl(rawUrl);
    const state = loadState();
    state.stats.searches_count += 1;
    let resolvedTrack: TrackRecord | null = null;

    if (parsed.valid && parsed.platform === 'Deezer' && parsed.item_type === 'track' && /^\d+$/.test(parsed.item_id)) {
      try {
        const item = await fetchJsonWithTimeout(`https://api.deezer.com/track/${encodeURIComponent(parsed.item_id)}`);
        if (item?.id) {
          resolvedTrack = {
            track_id: `deezer-${item.id}`,
            title: String(item.title || 'Unknown Title'),
            artist: String(item.artist?.name || 'Unknown Artist'),
            duration: Number(item.duration || 0),
            source: 'deezer',
            source_url: String(item.link || parsed.url),
            audio_url: String(item.preview || ''),
            album: String(item.album?.title || ''),
            license: 'Deezer Official Preview (30s)',
            is_preview: true,
          };
        }
      } catch {
        // Return parsed metadata even if live lookup fails
      }
    }

    appendLog(
      state,
      parsed.valid ? 'INFO' : 'WARNING',
      'url_parser',
      parsed.valid ? `Validated ${parsed.platform} URL (${parsed.item_type}).` : `Rejected URL (${parsed.reason}).`,
    );
    saveState(state);
    res.json({ parsed, resolvedTrack });
  });

  // ── Bot Username Format Check & BotFather Guidance ────────────────────
  app.get('/api/bot/check-username', (req: Request, res: Response) => {
    const raw = String(req.query.username || '').trim().replace(/^@/, '');
    const formatValid = /^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(raw) && raw.toLowerCase().endsWith('bot');
    res.json({
      username: raw ? `@${raw}` : '',
      formatValid,
      noteAr: formatValid
        ? 'الصيغة مطابقة لشروط Telegram (5-32 حرفاً وتنتهي بـ bot). التحقق النهائي من التوفر والتغيير يتمان حصراً داخل @BotFather.'
        : 'يجب أن يبدأ اسم المستخدم بحرف إنجليزي، طوله 5 إلى 32 حرفاً، وينتهي بـ bot (مثال: AvixMusicOfficialBot).',
      noteEn: formatValid
        ? 'Format matches Telegram rules (5-32 chars ending in bot). Final availability check and update must be done in @BotFather.'
        : 'Username must start with a letter, be 5–32 chars (letters, digits, underscore), and end with "bot".',
      botFatherUrl: 'https://t.me/BotFather',
    });
  });

  // ── Preview State & Admin Controls API ────────────────────────────────
  app.get('/api/bot/state', (_req: Request, res: Response) => {
    res.json(loadState());
  });

  app.post('/api/bot/settings', (req: Request, res: Response) => {
    const state = loadState();
    const patch = req.body || {};
    if (typeof patch.bot_display_name === 'string') {
      state.settings.bot_display_name = patch.bot_display_name.trim().slice(0, 64) || 'AVIX MUSIC';
    }
    if (typeof patch.bot_tagline === 'string') {
      state.settings.bot_tagline = patch.bot_tagline.trim().slice(0, 120);
    }
    if (typeof patch.bot_description === 'string') {
      state.settings.bot_description = patch.bot_description.trim().slice(0, 512);
    }
    if (typeof patch.bot_username_target === 'string') {
      state.settings.bot_username_target = patch.bot_username_target.replace(/^@/, '').trim().slice(0, 32);
    }
    if (typeof patch.welcome_message_ar === 'string') {
      state.settings.welcome_message_ar = patch.welcome_message_ar.slice(0, 1000);
    }
    if (typeof patch.welcome_message_en === 'string') {
      state.settings.welcome_message_en = patch.welcome_message_en.slice(0, 1000);
    }
    if (typeof patch.source_itunes_enabled === 'boolean') {
      state.settings.source_itunes_enabled = patch.source_itunes_enabled;
    }
    if (typeof patch.source_deezer_enabled === 'boolean') {
      state.settings.source_deezer_enabled = patch.source_deezer_enabled;
    }
    if (typeof patch.source_jamendo_enabled === 'boolean') {
      state.settings.source_jamendo_enabled = patch.source_jamendo_enabled;
    }
    if (typeof patch.source_library_enabled === 'boolean') {
      state.settings.source_library_enabled = patch.source_library_enabled;
    }
    if (patch.default_language === 'ar' || patch.default_language === 'en') {
      state.settings.default_language = patch.default_language;
    }
    appendLog(state, 'INFO', 'admin.settings', 'Updated bot identity and source settings.');
    saveState(state);
    res.json(state);
  });

  app.post('/api/bot/play-event', (req: Request, res: Response) => {
    const state = loadState();
    const title = String(req.body?.title || '').slice(0, 120);
    state.stats.plays_count += 1;
    if (title) appendLog(state, 'INFO', 'player', `Played "${title}".`);
    saveState(state);
    res.json({ plays_count: state.stats.plays_count });
  });

  app.post('/api/bot/favorites/toggle', (req: Request, res: Response) => {
    const state = loadState();
    const track = req.body?.track as TrackRecord | undefined;
    if (!track?.track_id) {
      res.status(400).json({ error: 'Invalid track' });
      return;
    }
    const existingIdx = state.favorites.findIndex((t) => t.track_id === track.track_id);
    if (existingIdx >= 0) {
      state.favorites.splice(existingIdx, 1);
    } else {
      state.favorites.unshift(track);
    }
    saveState(state);
    res.json({ favorites: state.favorites });
  });

  app.post('/api/bot/users/:userId/ban', (req: Request, res: Response) => {
    const userId = Number(req.params.userId);
    const banned = Boolean(req.body?.banned);
    const state = loadState();
    const user = state.users.find((u) => u.user_id === userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (user.role === 'super_admin') {
      res.status(400).json({ error: 'Cannot ban super admin' });
      return;
    }
    user.is_banned = banned;
    appendLog(state, 'INFO', 'admin.users', `${banned ? 'Banned' : 'Unbanned'} user ${userId}.`);
    saveState(state);
    res.json(state);
  });

  app.post('/api/bot/users/:userId/role', (req: Request, res: Response) => {
    const userId = Number(req.params.userId);
    const role = req.body?.role;
    if (role !== 'admin' && role !== 'user') {
      res.status(400).json({ error: 'Invalid role' });
      return;
    }
    const state = loadState();
    const user = state.users.find((u) => u.user_id === userId);
    if (!user || user.role === 'super_admin') {
      res.status(400).json({ error: 'Cannot change role for this user' });
      return;
    }
    user.role = role;
    appendLog(state, 'INFO', 'admin.roles', `Updated user ${userId} role to ${role}.`);
    saveState(state);
    res.json(state);
  });

  app.post('/api/bot/library', (req: Request, res: Response) => {
    const state = loadState();
    const title = String(req.body?.title || '').trim().slice(0, 120);
    const artist = String(req.body?.artist || '').trim().slice(0, 120);
    const category = String(req.body?.category || 'general').trim().toLowerCase().slice(0, 40);
    const sourceUrl = String(req.body?.source_url || '').trim().slice(0, 400);
    const license = String(req.body?.license || 'Licensed Reference').trim().slice(0, 120);
    const duration = Math.max(0, Math.min(36000, Number(req.body?.duration || 180)));

    if (!title || !artist) {
      res.status(400).json({ error: 'Title and artist are required' });
      return;
    }
    if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) {
      res.status(400).json({ error: 'Only http/https source URLs are allowed' });
      return;
    }
    state.library.unshift({
      track_id: `lib-${Date.now()}`,
      title,
      artist,
      category,
      duration,
      source: 'library',
      source_url: sourceUrl,
      audio_url: '',
      license,
      is_preview: false,
    });
    appendLog(state, 'INFO', 'admin.library', `Added licensed entry "${title}" by ${artist}.`);
    saveState(state);
    res.json(state);
  });

  app.delete('/api/bot/library/:trackId', (req: Request, res: Response) => {
    const state = loadState();
    const trackId = String(req.params.trackId || '');
    state.library = state.library.filter((t) => t.track_id !== trackId);
    appendLog(state, 'INFO', 'admin.library', `Removed library entry ${trackId}.`);
    saveState(state);
    res.json(state);
  });

  app.post('/api/bot/playlists', (req: Request, res: Response) => {
    const state = loadState();
    const name = String(req.body?.name || '').trim().slice(0, 80);
    const description = String(req.body?.description || '').trim().slice(0, 200);
    if (!name) {
      res.status(400).json({ error: 'Playlist name required' });
      return;
    }
    const nextId = state.playlists.length > 0 ? Math.max(...state.playlists.map((p) => p.id)) + 1 : 1;
    state.playlists.unshift({
      id: nextId,
      name,
      description,
      tracks: [],
      created_at: new Date().toISOString().slice(0, 10),
    });
    appendLog(state, 'INFO', 'playlists', `Created playlist "${name}".`);
    saveState(state);
    res.json(state);
  });

  // ── Vite Dev / Static Prod Middleware ─────────────────────────────────
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.use('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AVIX MUSIC Control Center running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AVIX MUSIC server:', err);
  process.exit(1);
});
