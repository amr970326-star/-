import React, { useState } from 'react';
import {
  Send,
  Search,
  Link2,
  Library,
  ListMusic,
  Heart,
  HelpCircle,
  Settings,
  Shield,
  Trash2,
  Play,
  ExternalLink,
} from 'lucide-react';
import {
  AVIX_OFFICIAL_CARD_IMG,
  BotState,
  formatTime,
  Lang,
  ParsedUrlResult,
  TrackRecord,
} from '../types';
import { NowPlayingCard } from './NowPlayingCard';

interface BotMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  showMenu?: boolean;
  showPlayer?: boolean;
  tracks?: TrackRecord[];
  parsedUrl?: ParsedUrlResult;
  showQueue?: boolean;
}

interface BotSimulatorProps {
  botState: BotState;
  lang: Lang;
  currentTrack: TrackRecord | null;
  queue: TrackRecord[];
  elapsed: number;
  duration: number;
  isPlaying: boolean;
  isPaused: boolean;
  volume: number;
  shuffle: boolean;
  repeatMode: 'off' | 'all' | 'one';
  onPlayTrack: (track: TrackRecord) => void;
  onEnqueueTrack: (track: TrackRecord) => void;
  onRemoveQueue: (index: number) => void;
  onClearQueue: () => void;
  onPlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onReplay: () => void;
  onStop: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: (track: TrackRecord) => void;
  onSwitchLanguage: (lang: Lang) => void;
  onOpenAdmin: () => void;
  onStateRefresh: () => void;
}

export const BotSimulator: React.FC<BotSimulatorProps> = ({
  botState,
  lang,
  currentTrack,
  queue,
  elapsed,
  duration,
  isPlaying,
  isPaused,
  volume,
  shuffle,
  repeatMode,
  onPlayTrack,
  onEnqueueTrack,
  onRemoveQueue,
  onClearQueue,
  onPlayPause,
  onNext,
  onPrev,
  onReplay,
  onStop,
  onSeek,
  onVolumeChange,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavorite,
  onSwitchLanguage,
  onOpenAdmin,
  onStateRefresh,
}) => {
  const welcomeText =
    lang === 'ar'
      ? botState.settings.welcome_message_ar
      : botState.settings.welcome_message_en;

  const [mode, setMode] = useState<'private' | 'group'>('private');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<BotMessage[]>([
    { id: 'welcome', sender: 'bot', text: welcomeText, showMenu: true },
  ]);

  const pushMsg = (msg: Omit<BotMessage, 'id'>) => {
    setMessages((prev) => [...prev.slice(-24), { ...msg, id: `${Date.now()}-${Math.random()}` }]);
  };

  const runSearch = async (query: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/music/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      const tracks = (data.results || []).slice(0, 6) as TrackRecord[];
      onStateRefresh();
      if (tracks.length === 0) {
        pushMsg({
          sender: 'bot',
          text:
            lang === 'ar'
              ? 'لم يتم العثور على نتائج مطابقة. جرّب كلمة بحث أخرى أو ابحث في المكتبة المرخصة.'
              : 'No matching tracks found. Try another query or browse the licensed library.',
        });
      } else {
        pushMsg({
          sender: 'bot',
          text:
            lang === 'ar'
              ? `نتائج البحث عن «${query}» (${tracks.length}):`
              : `Search results for "${query}" (${tracks.length}):`,
          tracks,
        });
      }
    } catch {
      pushMsg({
        sender: 'bot',
        text: lang === 'ar' ? 'تعذر الاتصال بخدمة البحث حالياً.' : 'Unable to reach search service.',
      });
    } finally {
      setBusy(false);
    }
  };

  const runUrlParse = async (url: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/music/parse-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      onStateRefresh();
      const parsed = data.parsed as ParsedUrlResult;
      if (data.resolvedTrack) {
        onPlayTrack(data.resolvedTrack);
        pushMsg({
          sender: 'bot',
          text:
            lang === 'ar'
              ? `تم التحقق من رابط ${parsed.platform} وتشغيل المعاينة الرسمية:`
              : `Verified ${parsed.platform} link and loaded official preview:`,
          showPlayer: true,
        });
      } else if (!parsed.valid) {
        pushMsg({
          sender: 'bot',
          text:
            lang === 'ar'
              ? 'الرابط غير صالح أو غير مدعوم أو تم حظره لأسباب أمنية.'
              : 'Invalid, unsupported, or blocked URL.',
        });
      } else {
        pushMsg({
          sender: 'bot',
          text:
            lang === 'ar'
              ? `تم التعرف على منصة ${parsed.platform}. هذه المنصة لا تتيح بثاً مباشراً داخل Telegram عبر API رسمي؛ يمكنك فتح المصدر الرسمي مباشرة:`
              : `Detected ${parsed.platform}. Direct streaming inside Telegram is not permitted via official API; open the official source below:`,
          parsedUrl: parsed,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCommand = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    pushMsg({ sender: 'user', text: trimmed });
    setInput('');

    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ').trim();

    if (/^https?:\/\//i.test(trimmed)) {
      await runUrlParse(trimmed);
      return;
    }

    switch (cmd) {
      case '/start':
        pushMsg({ sender: 'bot', text: welcomeText, showMenu: true });
        return;
      case '/help':
        pushMsg({
          sender: 'bot',
          text:
            lang === 'ar'
              ? 'الأوامر: /start · /search <اسم> · /play <اسم أو رابط> · /pause · /resume · /skip · /previous · /queue · /stop · /favorites · /settings · /admin · /about · /voicestatus'
              : 'Commands: /start · /search <query> · /play <query|url> · /pause · /resume · /skip · /previous · /queue · /stop · /favorites · /settings · /admin · /about · /voicestatus',
        });
        return;
      case '/about':
        pushMsg({
          sender: 'bot',
          text: `${botState.settings.bot_display_name}\nONE WORLD. ENDLESS POSSIBILITIES.\n\n${
            lang === 'ar'
              ? 'بوت موسيقى احترافي على Telegram يلتزم بالواجهات الرسمية والمصادر المرخصة دون سحب غير مصرح به من YouTube.'
              : 'A professional Telegram music bot built strictly on official APIs and licensed audio sources with zero unauthorized YouTube scraping.'
          }`,
        });
        return;
      case '/search':
        if (!arg) {
          pushMsg({
            sender: 'bot',
            text: lang === 'ar' ? 'اكتب اسم الأغنية بعد الأمر، مثال: /search Fairuz' : 'Provide a song name, e.g. /search Fairuz',
          });
          return;
        }
        await runSearch(arg);
        return;
      case '/play':
        if (!arg) {
          if (currentTrack) {
            pushMsg({ sender: 'bot', text: lang === 'ar' ? 'بطاقة التشغيل الحالية:' : 'Current track:', showPlayer: true });
          } else {
            pushMsg({
              sender: 'bot',
              text: lang === 'ar' ? 'أرسل اسم أغنية أو رابطاً بعد /play.' : 'Provide a song name or URL after /play.',
            });
          }
          return;
        }
        if (/^https?:\/\//i.test(arg)) {
          await runUrlParse(arg);
          return;
        }
        setBusy(true);
        try {
          const res = await fetch(`/api/music/search?q=${encodeURIComponent(arg)}`);
          const data = await res.json();
          const first = (data.results || [])[0] as TrackRecord | undefined;
          onStateRefresh();
          if (first) {
            onPlayTrack(first);
            pushMsg({
              sender: 'bot',
              text: lang === 'ar' ? `جارٍ تشغيل: ${first.title}` : `Now playing: ${first.title}`,
              showPlayer: true,
            });
          } else {
            pushMsg({ sender: 'bot', text: lang === 'ar' ? 'لم يُعثر على نتائج.' : 'No results found.' });
          }
        } finally {
          setBusy(false);
        }
        return;
      case '/pause':
        if (isPlaying && !isPaused) onPlayPause();
        pushMsg({ sender: 'bot', text: lang === 'ar' ? 'تم إيقاف التشغيل مؤقتاً.' : 'Playback paused.', showPlayer: true });
        return;
      case '/resume':
        if (isPaused || !isPlaying) onPlayPause();
        pushMsg({ sender: 'bot', text: lang === 'ar' ? 'تم استكمال التشغيل.' : 'Playback resumed.', showPlayer: true });
        return;
      case '/skip':
        onNext();
        pushMsg({ sender: 'bot', text: lang === 'ar' ? 'تم الانتقال إلى الأغنية التالية.' : 'Skipped to next track.', showPlayer: true });
        return;
      case '/previous':
        onPrev();
        pushMsg({ sender: 'bot', text: lang === 'ar' ? 'تم الرجوع إلى الأغنية السابقة.' : 'Returned to previous track.', showPlayer: true });
        return;
      case '/stop':
        onStop();
        pushMsg({ sender: 'bot', text: lang === 'ar' ? 'تم إيقاف التشغيل.' : 'Playback stopped.' });
        return;
      case '/queue':
        pushMsg({
          sender: 'bot',
          text: lang === 'ar' ? 'قائمة انتظار التشغيل:' : 'Playback Queue:',
          showQueue: true,
        });
        return;
      case '/favorites':
        if (botState.favorites.length === 0) {
          pushMsg({ sender: 'bot', text: lang === 'ar' ? 'لا توجد أغاني في المفضلة بعد.' : 'No saved favorites yet.' });
        } else {
          pushMsg({
            sender: 'bot',
            text: lang === 'ar' ? `الأغاني المفضلة (${botState.favorites.length}):` : `Favorites (${botState.favorites.length}):`,
            tracks: botState.favorites,
          });
        }
        return;
      case '/settings':
        onSwitchLanguage(lang === 'ar' ? 'en' : 'ar');
        pushMsg({
          sender: 'bot',
          text: lang === 'ar' ? 'Switched language to English.' : 'تم تغيير اللغة إلى العربية.',
        });
        return;
      case '/admin':
        onOpenAdmin();
        return;
      case '/voicestatus': {
        const res = await fetch('/api/voice/status');
        const vs = await res.json();
        pushMsg({
          sender: 'bot',
          text: `${lang === 'ar' ? vs.noteAr : vs.noteEn}\nFFmpeg: ${vs.ffmpegInstalled ? 'Installed' : 'Missing'} · PyTgCalls: Required`,
        });
        return;
      }
      default:
        await runSearch(trimmed);
    }
  };

  const handleMenuAction = (action: string) => {
    if (action === 'search') {
      pushMsg({
        sender: 'bot',
        text: lang === 'ar' ? 'اكتب اسم الأغنية أو الفنان في الشريط أدناه (مثال: Fairuz أو Daft Punk).' : 'Type a song or artist name below (e.g. Daft Punk).',
      });
    } else if (action === 'url') {
      pushMsg({
        sender: 'bot',
        text: lang === 'ar' ? 'أرسل رابطاً من Spotify أو Apple Music أو Deezer أو SoundCloud أو Jamendo أو YouTube.' : 'Paste a link from Spotify, Apple Music, Deezer, SoundCloud, Jamendo, or YouTube.',
      });
    } else if (action === 'library') {
      pushMsg({
        sender: 'bot',
        text: lang === 'ar' ? 'مكتبة الموسيقى المرخصة (مرجعيات رسمية قابلة للاستبدال بملفاتك):' : 'Licensed Library (official reference catalog):',
        tracks: botState.library,
      });
    } else if (action === 'playlists') {
      pushMsg({
        sender: 'bot',
        text:
          lang === 'ar'
            ? `قوائم التشغيل المتاحة (${botState.playlists.length}): ${botState.playlists.map((p) => p.name).join(' · ')}`
            : `Playlists (${botState.playlists.length}): ${botState.playlists.map((p) => p.name).join(' · ')}`,
      });
    } else if (action === 'favorites') {
      void handleCommand('/favorites');
    } else if (action === 'help') {
      void handleCommand('/help');
    } else if (action === 'settings') {
      void handleCommand('/settings');
    }
  };

  const quickCommands = ['/start', '/search Daft Punk', '/queue', '/favorites', '/voicestatus', '/about'];
  const isFav = Boolean(currentTrack && botState.favorites.some((f) => f.track_id === currentTrack.track_id));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Telegram Bot Conversation Window */}
      <div className="lg:col-span-7 bg-[#0B0C10] border border-[#232630] rounded-xl overflow-hidden flex flex-col min-h-[600px]">
        {/* Bot Header */}
        <div className="px-5 py-3.5 border-b border-[#1D2029] flex items-center justify-between gap-4 bg-[#0E1015]">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={AVIX_OFFICIAL_CARD_IMG}
              alt="AVIX MUSIC Bot Avatar"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-[#343846] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F1F2F5] truncate">
                {botState.settings.bot_display_name}
              </div>
              <div className="text-xs text-[#989DA9] font-mono truncate">
                @{botState.settings.bot_username_target} · {mode === 'private' ? (lang === 'ar' ? 'محادثة خاصة' : 'Private Chat') : lang === 'ar' ? 'مجموعة' : 'Group Mode'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#14171F] rounded-lg shrink-0">
            <button
              onClick={() => setMode('private')}
              className={`px-3 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                mode === 'private' ? 'bg-[#DC2626] text-white' : 'text-[#989DA9] hover:text-white'
              }`}
            >
              {lang === 'ar' ? 'خاص' : 'Private'}
            </button>
            <button
              onClick={() => setMode('group')}
              className={`px-3 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                mode === 'group' ? 'bg-[#DC2626] text-white' : 'text-[#989DA9] hover:text-white'
              }`}
            >
              {lang === 'ar' ? 'مجموعة' : 'Group'}
            </button>
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[500px]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[92%] rounded-xl px-4 py-3 text-sm leading-relaxed space-y-3 ${
                  msg.sender === 'user'
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#14171F] border border-[#232630] text-[#E8E9EC]'
                }`}
              >
                <p className="whitespace-pre-line">{msg.text}</p>

                {msg.showMenu && (
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button onClick={() => handleMenuAction('search')} className="px-3 py-2 rounded-lg bg-[#0E1015] hover:bg-[#1E222E] border border-[#2A2E3B] text-xs flex items-center gap-2 transition-colors whitespace-nowrap">
                      <Search className="w-3.5 h-3.5 text-[#DC2626]" />
                      <span>{lang === 'ar' ? 'البحث عن أغنية' : 'Search Song'}</span>
                    </button>
                    <button onClick={() => handleMenuAction('url')} className="px-3 py-2 rounded-lg bg-[#0E1015] hover:bg-[#1E222E] border border-[#2A2E3B] text-xs flex items-center gap-2 transition-colors whitespace-nowrap">
                      <Link2 className="w-3.5 h-3.5 text-[#DC2626]" />
                      <span>{lang === 'ar' ? 'البحث باستخدام رابط' : 'Search by Link'}</span>
                    </button>
                    <button onClick={() => handleMenuAction('library')} className="px-3 py-2 rounded-lg bg-[#0E1015] hover:bg-[#1E222E] border border-[#2A2E3B] text-xs flex items-center gap-2 transition-colors whitespace-nowrap">
                      <Library className="w-3.5 h-3.5 text-[#989DA9]" />
                      <span>{lang === 'ar' ? 'مكتبة الموسيقى' : 'Music Library'}</span>
                    </button>
                    <button onClick={() => handleMenuAction('playlists')} className="px-3 py-2 rounded-lg bg-[#0E1015] hover:bg-[#1E222E] border border-[#2A2E3B] text-xs flex items-center gap-2 transition-colors whitespace-nowrap">
                      <ListMusic className="w-3.5 h-3.5 text-[#989DA9]" />
                      <span>{lang === 'ar' ? 'قائمة التشغيل' : 'Playlists'}</span>
                    </button>
                    <button onClick={() => handleMenuAction('favorites')} className="px-3 py-2 rounded-lg bg-[#0E1015] hover:bg-[#1E222E] border border-[#2A2E3B] text-xs flex items-center gap-2 transition-colors whitespace-nowrap">
                      <Heart className="w-3.5 h-3.5 text-[#989DA9]" />
                      <span>{lang === 'ar' ? 'المفضلة' : 'Favorites'}</span>
                    </button>
                    <button onClick={() => handleMenuAction('help')} className="px-3 py-2 rounded-lg bg-[#0E1015] hover:bg-[#1E222E] border border-[#2A2E3B] text-xs flex items-center gap-2 transition-colors whitespace-nowrap">
                      <HelpCircle className="w-3.5 h-3.5 text-[#989DA9]" />
                      <span>{lang === 'ar' ? 'المساعدة' : 'Help'}</span>
                    </button>
                    <button onClick={() => handleMenuAction('settings')} className="px-3 py-2 rounded-lg bg-[#0E1015] hover:bg-[#1E222E] border border-[#2A2E3B] text-xs flex items-center gap-2 transition-colors whitespace-nowrap">
                      <Settings className="w-3.5 h-3.5 text-[#989DA9]" />
                      <span>{lang === 'ar' ? 'الإعدادات' : 'Settings'}</span>
                    </button>
                    <button onClick={onOpenAdmin} className="px-3 py-2 rounded-lg bg-[#0E1015] hover:bg-[#1E222E] border border-[#2A2E3B] text-xs flex items-center gap-2 transition-colors whitespace-nowrap">
                      <Shield className="w-3.5 h-3.5 text-[#DC2626]" />
                      <span>{lang === 'ar' ? 'لوحة المدير' : 'Admin Panel'}</span>
                    </button>
                  </div>
                )}

                {msg.tracks && msg.tracks.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    {msg.tracks.map((tr) => (
                      <div
                        key={tr.track_id}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#0E1015] border border-[#232630]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#F1F2F5] truncate">{tr.title}</div>
                          <div className="text-[11px] text-[#989DA9] truncate tabular-nums">
                            {tr.artist} · {formatTime(tr.duration)} · {tr.source}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => onPlayTrack(tr)}
                            className="p-1.5 rounded-md bg-[#DC2626] hover:bg-[#EF4444] text-white transition-colors"
                            title={lang === 'ar' ? 'تشغيل' : 'Play'}
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onEnqueueTrack(tr)}
                            className="px-2 py-1 rounded-md bg-[#1D202A] hover:bg-[#2A2E3B] text-[11px] text-[#E8E9EC]"
                          >
                            {lang === 'ar' ? '+ قائمة' : '+ Queue'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {msg.parsedUrl && msg.parsedUrl.url && (
                  <a
                    href={msg.parsedUrl.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-white text-xs font-medium transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? `فتح في ${msg.parsedUrl.platform}` : `Open on ${msg.parsedUrl.platform}`}</span>
                  </a>
                )}

                {msg.showQueue && (
                  <div className="space-y-2 pt-1">
                    {queue.length === 0 ? (
                      <p className="text-xs text-[#989DA9]">
                        {lang === 'ar' ? 'لا توجد أغانٍ منتظرة.' : 'Queue is empty.'}
                      </p>
                    ) : (
                      <>
                        {queue.map((q, i) => (
                          <div key={`${q.track_id}-${i}`} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#0E1015] text-xs">
                            <span className="truncate tabular-nums">
                              {i + 1}. {q.title} — {q.artist}
                            </span>
                            <button onClick={() => onRemoveQueue(i)} className="text-[#989DA9] hover:text-[#EF4444]">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                        <button
                          onClick={onClearQueue}
                          className="text-xs text-[#EF4444] hover:underline"
                        >
                          {lang === 'ar' ? 'مسح قائمة الانتظار' : 'Clear queue'}
                        </button>
                      </>
                    )}
                  </div>
                )}

                {msg.showPlayer && currentTrack && (
                  <div className="text-xs text-[#989DA9] font-mono tabular-nums pt-1 border-t border-[#232630]">
                    {currentTrack.title} · {formatTime(elapsed)} / {formatTime(duration)}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Quick Command Bar */}
        <div className="px-4 pt-3 border-t border-[#1D2029] flex items-center gap-1.5 overflow-x-auto">
          {quickCommands.map((qc) => (
            <button
              key={qc}
              onClick={() => void handleCommand(qc)}
              className="px-2.5 py-1 rounded-md bg-[#14171F] hover:bg-[#1E222E] text-[11px] font-mono text-[#989DA9] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {qc}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleCommand(input);
          }}
          className="p-4 flex items-center gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              lang === 'ar'
                ? 'اكتب اسم أغنية، رابطاً موسيقياً، أو أمراً (/start)...'
                : 'Type a song name, music URL, or command (/start)...'
            }
            className="flex-1 px-4 py-2.5 rounded-lg bg-[#14171F] border border-[#232630] text-sm text-[#E8E9EC] placeholder:text-[#6B7080] focus:outline-none focus:border-[#DC2626]"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] disabled:opacity-50 text-white text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>{busy ? '...' : lang === 'ar' ? 'إرسال' : 'Send'}</span>
          </button>
        </form>
      </div>

      {/* Live Fixed-Identity Card + Queue */}
      <div className="lg:col-span-5 space-y-6">
        <NowPlayingCard
          botName={botState.settings.bot_display_name}
          track={currentTrack}
          elapsed={elapsed}
          duration={duration}
          isPlaying={isPlaying}
          isPaused={isPaused}
          volume={volume}
          shuffle={shuffle}
          repeatMode={repeatMode}
          isFavorite={isFav}
          lang={lang}
          compact
          onPlayPause={onPlayPause}
          onNext={onNext}
          onPrev={onPrev}
          onReplay={onReplay}
          onStop={onStop}
          onSeek={onSeek}
          onVolumeChange={onVolumeChange}
          onToggleShuffle={onToggleShuffle}
          onCycleRepeat={onCycleRepeat}
          onToggleFavorite={currentTrack ? () => onToggleFavorite(currentTrack) : undefined}
        />

        <div className="bg-[#0B0C10] border border-[#232630] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#F1F2F5]">
              {lang === 'ar' ? `قائمة الانتظار (${queue.length})` : `Up Next Queue (${queue.length})`}
            </h3>
            {queue.length > 0 && (
              <button onClick={onClearQueue} className="text-xs text-[#EF4444] hover:underline">
                {lang === 'ar' ? 'مسح الكل' : 'Clear all'}
              </button>
            )}
          </div>

          {queue.length === 0 ? (
            <p className="text-xs text-[#989DA9] leading-relaxed">
              {lang === 'ar'
                ? 'أضف أغاني من البحث أو المكتبة المرخصة لتظهر هنا ويمكنك ترتيبها أو حذفها.'
                : 'Queue tracks from live search or the licensed library to manage playback order here.'}
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {queue.map((item, idx) => (
                <div
                  key={`${item.track_id}-${idx}`}
                  className="flex items-center justify-between gap-3 py-2 border-b border-[#1A1D26] last:border-none"
                >
                  <div className="min-w-0">
                    <div className="text-sm text-[#E8E9EC] truncate tabular-nums">
                      {idx + 1}. {item.title}
                    </div>
                    <div className="text-xs text-[#989DA9] truncate tabular-nums">
                      {item.artist} · {formatTime(item.duration)} · {item.source}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => onPlayTrack(item)}
                      className="p-1.5 rounded-md bg-[#14171F] hover:bg-[#DC2626] text-[#E8E9EC] transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onRemoveQueue(idx)}
                      className="p-1.5 rounded-md bg-[#14171F] hover:text-[#EF4444] text-[#989DA9] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
