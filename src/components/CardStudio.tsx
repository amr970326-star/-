import React, { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { AVIX_OFFICIAL_CARD_IMG, formatTime, Lang } from '../types';
import { NowPlayingCard } from './NowPlayingCard';

interface CardStudioProps {
  botName: string;
  lang: Lang;
}

export const CardStudio: React.FC<CardStudioProps> = ({ botName, lang }) => {
  const [title, setTitle] = useState('Obsidian Horizon');
  const [artist, setArtist] = useState('AVIX Sound Collective');
  const [source, setSource] = useState('deezer');
  const [duration, setDuration] = useState(214);
  const [elapsed, setElapsed] = useState(86);
  const [status, setStatus] = useState<'PLAYING' | 'PAUSED'>('PLAYING');
  const [exporting, setExporting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const exportPng = async () => {
    setExporting(true);
    try {
      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 520;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Obsidian background
      ctx.fillStyle = '#070709';
      ctx.fillRect(0, 0, 1080, 520);

      // Subtle chrome frame
      ctx.strokeStyle = '#2A2C34';
      ctx.lineWidth = 2;
      ctx.strokeRect(16, 16, 1048, 488);

      // Precision crimson top line
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(16, 16, 1048, 4);

      // Load fixed official AVIX image
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          ctx.drawImage(img, 56, 80, 360, 360);
          ctx.strokeStyle = '#4B4F5A';
          ctx.lineWidth = 2;
          ctx.strokeRect(55, 79, 362, 362);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = AVIX_OFFICIAL_CARD_IMG;
      });

      // Brand label
      ctx.fillStyle = '#DC2626';
      ctx.font = 'bold 24px Outfit, sans-serif';
      ctx.fillText((botName || 'AVIX MUSIC').toUpperCase(), 460, 110);

      // Status line
      ctx.fillStyle = '#989DA9';
      ctx.font = '20px "JetBrains Mono", monospace';
      ctx.fillText(`${status}  ·  ${source.toUpperCase()}`, 460, 148);

      // Dynamic Title
      ctx.fillStyle = '#F2F3F7';
      ctx.font = 'bold 44px Cairo, Outfit, sans-serif';
      ctx.fillText(title.slice(0, 28) || 'Untitled', 460, 232);

      // Dynamic Artist
      ctx.fillStyle = '#B4B9C4';
      ctx.font = '28px Cairo, Outfit, sans-serif';
      ctx.fillText(artist.slice(0, 36) || 'Unknown Artist', 460, 284);

      // Progress Bar
      const bx = 460;
      const by = 352;
      const bw = 556;
      const bh = 10;
      ctx.fillStyle = '#272931';
      ctx.fillRect(bx, by, bw, bh);

      const ratio = duration > 0 ? Math.max(0, Math.min(1, elapsed / duration)) : 0;
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(bx, by, Math.max(4, bw * ratio), bh);

      ctx.beginPath();
      ctx.arc(bx + bw * ratio, by + 5, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#F2F3F7';
      ctx.fill();
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Timestamps
      ctx.fillStyle = '#E5E7EB';
      ctx.font = '20px "JetBrains Mono", monospace';
      ctx.fillText(formatTime(elapsed), bx, 398);
      ctx.fillStyle = '#989DA9';
      ctx.fillText(formatTime(duration), bx + bw - 68, 398);

      // Tagline
      ctx.fillStyle = '#6E727E';
      ctx.font = '15px Outfit, sans-serif';
      ctx.fillText('ONE WORLD. ENDLESS POSSIBILITIES.', 460, 464);

      const link = document.createElement('a');
      link.download = `avix-card-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'track'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#1D2029] pb-6">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-semibold text-[#F1F2F5]">
            {lang === 'ar' ? 'استوديو بطاقة التشغيل الرسمية' : 'Official Now Playing Card Studio'}
          </h2>
          <p className="text-sm text-[#989DA9] max-w-2xl">
            {lang === 'ar'
              ? 'صورة AVIX MUSIC الرسمية تبقى ثابتة في كل البطاقات ولا تتغير حسب غلاف الأغنية؛ تتغير فقط بيانات الأغنية، الفنان، المدة، وشريط التقدم.'
              : 'The official AVIX MUSIC artwork remains permanently locked on every card; only track title, artist, duration, elapsed time, and progress update.'}
          </p>
        </div>
        <button
          onClick={exportPng}
          disabled={exporting}
          className="px-4 py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] disabled:opacity-60 text-white text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{exporting ? (lang === 'ar' ? 'جارٍ التصدير...' : 'Exporting...') : lang === 'ar' ? 'تصدير البطاقة PNG' : 'Export Card PNG'}</span>
        </button>
      </div>

      <NowPlayingCard
        botName={botName}
        track={{
          track_id: 'preview-card',
          title,
          artist,
          duration,
          source,
          source_url: '',
          audio_url: '',
        }}
        elapsed={elapsed}
        duration={duration}
        isPlaying={status === 'PLAYING'}
        isPaused={status === 'PAUSED'}
        volume={80}
        shuffle={false}
        repeatMode="off"
        isFavorite={false}
        lang={lang}
        onSeek={(sec) => setElapsed(sec)}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <label className="space-y-2 block">
          <span className="text-xs text-[#989DA9]">{lang === 'ar' ? 'اسم الأغنية' : 'Track Title'}</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0E1015] border border-[#232630] text-sm text-[#E8E9EC] focus:outline-none focus:border-[#DC2626]"
          />
        </label>
        <label className="space-y-2 block">
          <span className="text-xs text-[#989DA9]">{lang === 'ar' ? 'اسم الفنان أو المغني' : 'Artist Name'}</span>
          <input
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0E1015] border border-[#232630] text-sm text-[#E8E9EC] focus:outline-none focus:border-[#DC2626]"
          />
        </label>
        <label className="space-y-2 block">
          <span className="text-xs text-[#989DA9]">{lang === 'ar' ? 'المصدر الرسمي' : 'Official Source'}</span>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0E1015] border border-[#232630] text-sm text-[#E8E9EC] focus:outline-none focus:border-[#DC2626]"
          >
            <option value="deezer">Deezer</option>
            <option value="itunes">iTunes</option>
            <option value="jamendo">Jamendo</option>
            <option value="library">Library</option>
          </select>
        </label>
        <label className="space-y-2 block">
          <span className="text-xs text-[#989DA9]">{lang === 'ar' ? 'المدة الإجمالية (ثانية)' : 'Total Duration (sec)'}</span>
          <input
            type="number"
            min={15}
            max={1200}
            value={duration}
            onChange={(e) => {
              const next = Math.max(15, Number(e.target.value || 15));
              setDuration(next);
              if (elapsed > next) setElapsed(next);
            }}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0E1015] border border-[#232630] text-sm font-mono tabular-nums text-[#E8E9EC] focus:outline-none focus:border-[#DC2626]"
          />
        </label>
        <label className="space-y-2 block">
          <span className="text-xs text-[#989DA9]">
            {lang === 'ar' ? `الوقت الحالي (${formatTime(elapsed)})` : `Current Time (${formatTime(elapsed)})`}
          </span>
          <input
            type="range"
            min={0}
            max={duration}
            value={elapsed}
            onChange={(e) => setElapsed(Number(e.target.value))}
            className="w-full mt-3 accent-[#DC2626] cursor-pointer"
          />
        </label>
        <div className="space-y-2">
          <span className="text-xs text-[#989DA9] block">{lang === 'ar' ? 'حالة التشغيل' : 'Playback State'}</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setStatus('PLAYING')}
              className={`py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                status === 'PLAYING'
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#0E1015] border border-[#232630] text-[#989DA9] hover:text-white'
              }`}
            >
              {lang === 'ar' ? 'قيد التشغيل' : 'Playing'}
            </button>
            <button
              onClick={() => setStatus('PAUSED')}
              className={`py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                status === 'PAUSED'
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#0E1015] border border-[#232630] text-[#989DA9] hover:text-white'
              }`}
            >
              {lang === 'ar' ? 'إيقاف مؤقت' : 'Paused'}
            </button>
          </div>
        </div>
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};
