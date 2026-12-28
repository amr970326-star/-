import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Square,
  Heart,
  Shuffle,
  Repeat,
  Volume2,
  ExternalLink,
  ListMusic,
} from 'lucide-react';
import { AVIX_OFFICIAL_CARD_IMG, formatTime, Lang, TrackRecord } from '../types';

interface NowPlayingCardProps {
  botName: string;
  track: TrackRecord | null;
  elapsed: number;
  duration: number;
  isPlaying: boolean;
  isPaused: boolean;
  volume: number;
  shuffle: boolean;
  repeatMode: 'off' | 'all' | 'one';
  isFavorite: boolean;
  lang: Lang;
  compact?: boolean;
  onPlayPause?: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  onReplay?: () => void;
  onStop?: () => void;
  onSeek?: (seconds: number) => void;
  onVolumeChange?: (vol: number) => void;
  onToggleShuffle?: () => void;
  onCycleRepeat?: () => void;
  onToggleFavorite?: () => void;
  onOpenQueue?: () => void;
}

export const NowPlayingCard: React.FC<NowPlayingCardProps> = ({
  botName,
  track,
  elapsed,
  duration,
  isPlaying,
  isPaused,
  volume,
  shuffle,
  repeatMode,
  isFavorite,
  lang,
  compact = false,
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
  onOpenQueue,
}) => {
  const safeDuration = Math.max(1, duration || track?.duration || 1);
  const progressPct = Math.max(0, Math.min(100, (elapsed / safeDuration) * 100));
  const statusText = !track
    ? lang === 'ar'
      ? 'جاهز للتشغيل'
      : 'Ready'
    : isPaused
      ? lang === 'ar'
        ? 'متوقف مؤقتاً'
        : 'Paused'
      : isPlaying
        ? lang === 'ar'
          ? 'قيد التشغيل'
          : 'Playing'
        : lang === 'ar'
          ? 'متوقف'
          : 'Stopped';

  return (
    <div className="bg-[#0B0C10] border border-[#232630] rounded-xl overflow-hidden">
      <div className="h-[2px] w-full bg-[#DC2626]" />
      <div className={`p-5 ${compact ? 'space-y-4' : 'space-y-5'}`}>
        <div className={`flex ${compact ? 'flex-col sm:flex-row' : 'flex-col md:flex-row'} gap-5 items-center`}>
          {/* FIXED Official AVIX Artwork — Never changes per song cover */}
          <div
            className={`${
              compact ? 'w-28 h-28' : 'w-44 h-44'
            } shrink-0 rounded-lg overflow-hidden border border-[#2C303D] bg-[#070709]`}
          >
            <img
              src={AVIX_OFFICIAL_CARD_IMG}
              alt="AVIX MUSIC Official Identity"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 min-w-0 w-full space-y-3 text-center sm:text-start">
            <div className="flex items-center justify-center sm:justify-between gap-3 flex-wrap">
              <span className="font-display text-xs font-semibold tracking-[0.18em] text-[#DC2626]">
                {botName || 'AVIX MUSIC'}
              </span>
              <span className="text-xs text-[#989DA9] font-mono tabular-nums">
                {statusText}
                {track ? ` · ${track.source.toUpperCase()}` : ''}
              </span>
            </div>

            <div className="space-y-1">
              <h3 className={`${compact ? 'text-lg' : 'text-2xl'} font-semibold text-[#F1F2F5] truncate`}>
                {track ? track.title : lang === 'ar' ? 'لا يوجد مسار قيد التشغيل' : 'No Active Track'}
              </h3>
              <p className="text-sm text-[#989DA9] truncate">
                {track
                  ? track.artist
                  : lang === 'ar'
                    ? 'ابحث عن أغنية أو اختر من المكتبة المرخصة'
                    : 'Search a song or select from the licensed library'}
              </p>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1.5 pt-1">
              <div className="relative h-2 bg-[#1D202A] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#DC2626] rounded-full transition-opacity duration-150"
                  style={{ width: `${track ? progressPct : 0}%` }}
                />
                {onSeek && track && (
                  <input
                    type="range"
                    min={0}
                    max={safeDuration}
                    value={Math.min(elapsed, safeDuration)}
                    onChange={(e) => onSeek(Number(e.target.value))}
                    aria-label={lang === 'ar' ? 'شريط التقدم' : 'Playback progress'}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-[#989DA9] font-mono tabular-nums">
                <span>{formatTime(track ? elapsed : 0)}</span>
                <span>{formatTime(track ? safeDuration : 0)}</span>
              </div>
            </div>

            {track?.license && (
              <p className="text-[11px] text-[#787E8C] truncate">{track.license}</p>
            )}
          </div>
        </div>

        {/* Inline Playback Controls */}
        {(onPlayPause || onNext || onPrev) && (
          <div className="pt-3 border-t border-[#1D2029] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {onPrev && (
                <button
                  onClick={onPrev}
                  className="p-2.5 rounded-lg bg-[#14171F] hover:bg-[#1E222E] text-[#E8E9EC] transition-colors whitespace-nowrap shrink-0"
                  title={lang === 'ar' ? 'السابق' : 'Previous'}
                >
                  <SkipBack className="w-4 h-4" />
                </button>
              )}
              {onPlayPause && (
                <button
                  onClick={onPlayPause}
                  className="px-4 py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-white font-medium text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  title={isPlaying && !isPaused ? (lang === 'ar' ? 'إيقاف مؤقت' : 'Pause') : lang === 'ar' ? 'تشغيل' : 'Play'}
                >
                  {isPlaying && !isPaused ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'إيقاف مؤقت' : 'Pause'}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'تشغيل' : 'Play'}</span>
                    </>
                  )}
                </button>
              )}
              {onNext && (
                <button
                  onClick={onNext}
                  className="p-2.5 rounded-lg bg-[#14171F] hover:bg-[#1E222E] text-[#E8E9EC] transition-colors whitespace-nowrap shrink-0"
                  title={lang === 'ar' ? 'التالي' : 'Next'}
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              )}
              {onReplay && (
                <button
                  onClick={onReplay}
                  className="p-2.5 rounded-lg bg-[#14171F] hover:bg-[#1E222E] text-[#989DA9] hover:text-[#E8E9EC] transition-colors whitespace-nowrap shrink-0"
                  title={lang === 'ar' ? 'إعادة' : 'Replay'}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              {onStop && (
                <button
                  onClick={onStop}
                  className="p-2.5 rounded-lg bg-[#14171F] hover:bg-[#1E222E] text-[#989DA9] hover:text-[#E8E9EC] transition-colors whitespace-nowrap shrink-0"
                  title={lang === 'ar' ? 'إيقاف' : 'Stop'}
                >
                  <Square className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {onToggleShuffle && (
                <button
                  onClick={onToggleShuffle}
                  className={`p-2 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    shuffle ? 'bg-[#DC2626]/20 text-[#EF4444]' : 'bg-[#14171F] text-[#989DA9] hover:text-[#E8E9EC]'
                  }`}
                  title={lang === 'ar' ? 'عشوائي' : 'Shuffle'}
                >
                  <Shuffle className="w-4 h-4" />
                </button>
              )}
              {onCycleRepeat && (
                <button
                  onClick={onCycleRepeat}
                  className={`px-2.5 py-2 rounded-lg text-xs font-mono flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    repeatMode !== 'off'
                      ? 'bg-[#DC2626]/20 text-[#EF4444]'
                      : 'bg-[#14171F] text-[#989DA9] hover:text-[#E8E9EC]'
                  }`}
                  title={lang === 'ar' ? 'تكرار' : 'Repeat'}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>{repeatMode.toUpperCase()}</span>
                </button>
              )}
              {onToggleFavorite && track && (
                <button
                  onClick={onToggleFavorite}
                  className={`p-2 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    isFavorite
                      ? 'bg-[#DC2626]/20 text-[#EF4444]'
                      : 'bg-[#14171F] text-[#989DA9] hover:text-[#E8E9EC]'
                  }`}
                  title={lang === 'ar' ? 'المفضلة' : 'Favorite'}
                >
                  <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
                </button>
              )}
              {onOpenQueue && (
                <button
                  onClick={onOpenQueue}
                  className="p-2 rounded-lg bg-[#14171F] text-[#989DA9] hover:text-[#E8E9EC] transition-colors whitespace-nowrap shrink-0"
                  title={lang === 'ar' ? 'قائمة الانتظار' : 'Queue'}
                >
                  <ListMusic className="w-4 h-4" />
                </button>
              )}
              {onVolumeChange && (
                <div className="flex items-center gap-2 ps-2">
                  <Volume2 className="w-4 h-4 text-[#989DA9]" />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={volume}
                    onChange={(e) => onVolumeChange(Number(e.target.value))}
                    aria-label={lang === 'ar' ? 'مستوى الصوت' : 'Volume'}
                    className="w-20 accent-[#DC2626] cursor-pointer"
                  />
                </div>
              )}
              {track?.source_url && /^https?:\/\//i.test(track.source_url) && (
                <a
                  href={track.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2 rounded-lg bg-[#14171F] hover:bg-[#1E222E] text-[#E8E9EC] text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'المصدر' : 'Source'}</span>
                </a>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] text-[#6D7382] pt-1">
          <span className="font-display tracking-[0.16em]">ONE WORLD. ENDLESS POSSIBILITIES.</span>
          <span>{lang === 'ar' ? 'هوية بصرية ثابتة' : 'Fixed Brand Artwork'}</span>
        </div>
      </div>
    </div>
  );
};
