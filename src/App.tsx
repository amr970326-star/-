import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Globe } from 'lucide-react';
import {
  AVIX_OFFICIAL_CARD_IMG,
  AVIX_STUDIO_HERO_IMG,
  BotState,
  Lang,
  NavSection,
  TrackRecord,
} from './types';
import { BotSimulator } from './components/BotSimulator';
import { DiscoveryPanel } from './components/DiscoveryPanel';
import { CardStudio } from './components/CardStudio';
import { AdminPanel } from './components/AdminPanel';
import { ProjectExplorer } from './components/ProjectExplorer';

const INITIAL_BOT_STATE: BotState = {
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
  stats: { groups_connected: 1, searches_count: 0, plays_count: 0 },
  users: [],
  favorites: [],
  playlists: [],
  library: [],
  logs: [],
};

export default function App() {
  const [lang, setLang] = useState<Lang>('ar');
  const [section, setSection] = useState<NavSection>('simulator');
  const [botState, setBotState] = useState<BotState>(INITIAL_BOT_STATE);

  // Playback engine state
  const [currentTrack, setCurrentTrack] = useState<TrackRecord | null>(null);
  const [queue, setQueue] = useState<TrackRecord[]>([]);
  const [history, setHistory] = useState<TrackRecord[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(80);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');

  const audioRef = useRef<HTMLAudioElement>(null);

  const refreshState = useCallback(async () => {
    try {
      const res = await fetch('/api/bot/state');
      if (res.ok) {
        setBotState(await res.json());
      }
    } catch {
      // Keep current state safely
    }
  }, []);

  useEffect(() => {
    void refreshState();
  }, [refreshState]);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.max(0, Math.min(1, volume / 100));
    }
  }, [volume]);

  const playTrack = useCallback(
    (track: TrackRecord) => {
      if (currentTrack && currentTrack.track_id !== track.track_id) {
        setHistory((prev) => [...prev.slice(-29), currentTrack]);
      }
      setCurrentTrack(track);
      setElapsed(0);
      setDuration(track.audio_url ? 30 : Math.max(30, track.duration || 180));
      setIsPlaying(true);
      setIsPaused(false);

      if (audioRef.current) {
        if (track.audio_url && /^https?:\/\//i.test(track.audio_url)) {
          audioRef.current.src = track.audio_url;
          audioRef.current.currentTime = 0;
          void audioRef.current.play().catch(() => {
            // Browser autoplay policy fallback — keep timer active cleanly
          });
        } else {
          audioRef.current.pause();
          audioRef.current.removeAttribute('src');
        }
      }

      void fetch('/api/bot/play-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: track.title }),
      }).then(() => refreshState());
    },
    [currentTrack, refreshState],
  );

  const handleNext = useCallback(() => {
    if (repeatMode === 'one' && currentTrack) {
      playTrack(currentTrack);
      return;
    }
    if (queue.length === 0) {
      if (repeatMode === 'all' && currentTrack) {
        playTrack(currentTrack);
      } else {
        setIsPlaying(false);
        setIsPaused(false);
        setElapsed(0);
      }
      return;
    }
    const idx = shuffle ? Math.floor(Math.random() * queue.length) : 0;
    const next = queue[idx];
    const remaining = queue.filter((_, i) => i !== idx);
    if (repeatMode === 'all' && currentTrack) {
      remaining.push(currentTrack);
    }
    setQueue(remaining);
    playTrack(next);
  }, [currentTrack, playTrack, queue, repeatMode, shuffle]);

  const handlePrev = useCallback(() => {
    if (history.length === 0) {
      if (currentTrack) playTrack(currentTrack);
      return;
    }
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    if (currentTrack) setQueue((q) => [currentTrack, ...q]);
    playTrack(prev);
  }, [currentTrack, history, playTrack]);

  // Smooth playback timer for reference tracks without audio streams
  useEffect(() => {
    if (!currentTrack || !isPlaying || isPaused) return;
    if (currentTrack.audio_url) return;

    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= duration) {
          handleNext();
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [currentTrack, duration, handleNext, isPaused, isPlaying]);

  const handlePlayPause = () => {
    if (!currentTrack) return;
    if (isPlaying && !isPaused) {
      setIsPaused(true);
      audioRef.current?.pause();
    } else {
      setIsPlaying(true);
      setIsPaused(false);
      if (currentTrack.audio_url && audioRef.current) {
        void audioRef.current.play().catch(() => undefined);
      }
    }
  };

  const handleReplay = () => {
    if (!currentTrack) return;
    setElapsed(0);
    setIsPlaying(true);
    setIsPaused(false);
    if (currentTrack.audio_url && audioRef.current) {
      audioRef.current.currentTime = 0;
      void audioRef.current.play().catch(() => undefined);
    }
  };

  const handleStop = () => {
    audioRef.current?.pause();
    setIsPlaying(false);
    setIsPaused(false);
    setElapsed(0);
    setCurrentTrack(null);
  };

  const handleSeek = (sec: number) => {
    setElapsed(sec);
    if (currentTrack?.audio_url && audioRef.current) {
      audioRef.current.currentTime = Math.min(sec, audioRef.current.duration || sec);
    }
  };

  const handleToggleFavorite = async (track: TrackRecord) => {
    const res = await fetch('/api/bot/favorites/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ track }),
    });
    if (res.ok) {
      const data = await res.json();
      setBotState((prev) => ({ ...prev, favorites: data.favorites }));
    }
  };

  const navItems: Array<{ id: NavSection; ar: string; en: string }> = [
    { id: 'simulator', ar: 'محاكي البوت', en: 'Bot Simulator' },
    { id: 'discovery', ar: 'البحث والمكتبة', en: 'Discovery' },
    { id: 'card-studio', ar: 'بطاقة التشغيل', en: 'Card Studio' },
    { id: 'admin', ar: 'لوحة المدير', en: 'Admin Panel' },
    { id: 'project', ar: 'ملفات المشروع', en: 'Bot Files' },
  ];

  return (
    <div className="min-h-screen bg-[#070709] text-[#E8E9EC] flex flex-col">
      {/* Hidden Real Audio Element for Legal Deezer / iTunes Previews */}
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setElapsed(Math.floor(e.currentTarget.currentTime))}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setDuration(Math.floor(e.currentTarget.duration));
          }
        }}
        onEnded={handleNext}
      />

      {/* Top Navigation Bar — Clean 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-[#070709]/92 backdrop-blur-md border-b border-[#1A1D26]">
        <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setSection('simulator');
            }}
            className="font-display text-lg font-bold tracking-[0.18em] text-[#F1F2F5] whitespace-nowrap shrink-0"
          >
            AVIX MUSIC
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  section === item.id
                    ? 'text-[#F1F2F5] border-[#DC2626]'
                    : 'text-[#989DA9] border-transparent hover:text-[#F1F2F5]'
                }`}
              >
                {lang === 'ar' ? item.ar : item.en}
              </button>
            ))}
          </nav>

          <a
            href="/api/project/download"
            className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-white text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تحميل البوت ZIP' : 'Download ZIP'}</span>
          </a>
        </div>
      </header>

      {/* Mobile Section Tabs */}
      <div className="md:hidden border-b border-[#1A1D26] bg-[#0A0B0F] overflow-x-auto">
        <div className="px-4 py-2 flex items-center gap-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setSection(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs whitespace-nowrap shrink-0 transition-colors ${
                section === item.id
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#14171F] text-[#989DA9]'
              }`}
            >
              {lang === 'ar' ? item.ar : item.en}
            </button>
          ))}
        </div>
      </div>

      {/* Compact Luxury Identity Hero */}
      <section className="relative border-b border-[#1A1D26] overflow-hidden">
        <img
          src={AVIX_STUDIO_HERO_IMG}
          alt="AVIX MUSIC Studio Hardware"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070709] via-[#070709]/80 to-[#070709]/70" />

        <div className="relative max-w-[1320px] mx-auto px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5 min-w-0">
            <img
              src={AVIX_OFFICIAL_CARD_IMG}
              alt="AVIX MUSIC Official Mark"
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-xl object-cover border border-[#343846] shrink-0"
            />
            <div className="space-y-1 min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F2F5] font-display">
                {botState.settings.bot_display_name}
              </h1>
              <p className="text-xs sm:text-sm text-[#989DA9] font-display tracking-[0.16em]">
                ONE WORLD. ENDLESS POSSIBILITIES.
              </p>
            </div>
          </div>

          <button
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            className="self-start sm:self-center px-3.5 py-2 rounded-lg bg-[#0E1015]/90 hover:bg-[#191D27] border border-[#2A2E3B] text-xs text-[#E8E9EC] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-[#DC2626]" />
            <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
          </button>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1320px] w-full mx-auto px-6 py-8">
        {section === 'simulator' && (
          <BotSimulator
            botState={botState}
            lang={lang}
            currentTrack={currentTrack}
            queue={queue}
            elapsed={elapsed}
            duration={duration}
            isPlaying={isPlaying}
            isPaused={isPaused}
            volume={volume}
            shuffle={shuffle}
            repeatMode={repeatMode}
            onPlayTrack={playTrack}
            onEnqueueTrack={(tr) => setQueue((prev) => [...prev, tr])}
            onRemoveQueue={(idx) => setQueue((prev) => prev.filter((_, i) => i !== idx))}
            onClearQueue={() => setQueue([])}
            onPlayPause={handlePlayPause}
            onNext={handleNext}
            onPrev={handlePrev}
            onReplay={handleReplay}
            onStop={handleStop}
            onSeek={handleSeek}
            onVolumeChange={setVolume}
            onToggleShuffle={() => setShuffle((s) => !s)}
            onCycleRepeat={() =>
              setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
            }
            onToggleFavorite={handleToggleFavorite}
            onSwitchLanguage={setLang}
            onOpenAdmin={() => setSection('admin')}
            onStateRefresh={() => void refreshState()}
          />
        )}

        {section === 'discovery' && (
          <DiscoveryPanel
            botState={botState}
            lang={lang}
            onPlayTrack={(tr) => {
              playTrack(tr);
              setSection('simulator');
            }}
            onEnqueueTrack={(tr) => setQueue((prev) => [...prev, tr])}
            onToggleFavorite={handleToggleFavorite}
            onStateRefresh={() => void refreshState()}
          />
        )}

        {section === 'card-studio' && (
          <CardStudio botName={botState.settings.bot_display_name} lang={lang} />
        )}

        {section === 'admin' && (
          <AdminPanel botState={botState} lang={lang} onStateUpdate={setBotState} />
        )}

        {section === 'project' && <ProjectExplorer lang={lang} />}
      </main>

      <footer className="border-t border-[#1A1D26] bg-[#070709]">
        <div className="max-w-[1320px] mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#787E8C]">
          <span className="font-display tracking-[0.14em]">
            AVIX MUSIC · ONE WORLD. ENDLESS POSSIBILITIES.
          </span>
          <span>
            {lang === 'ar'
              ? 'واجهات API رسمية ومصادر صوت مرخصة فقط — بدون تنزيل مخالف من YouTube'
              : 'Official APIs and licensed audio sources only — zero unauthorized YouTube extraction'}
          </span>
        </div>
      </footer>
    </div>
  );
}
