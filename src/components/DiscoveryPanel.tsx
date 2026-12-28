import React, { useState } from 'react';
import { Search, Link2, Play, Heart, ExternalLink, Plus } from 'lucide-react';
import { BotState, formatTime, Lang, ParsedUrlResult, TrackRecord } from '../types';

interface DiscoveryPanelProps {
  botState: BotState;
  lang: Lang;
  onPlayTrack: (track: TrackRecord) => void;
  onEnqueueTrack: (track: TrackRecord) => void;
  onToggleFavorite: (track: TrackRecord) => void;
  onStateRefresh: () => void;
}

export const DiscoveryPanel: React.FC<DiscoveryPanelProps> = ({
  botState,
  lang,
  onPlayTrack,
  onEnqueueTrack,
  onToggleFavorite,
  onStateRefresh,
}) => {
  const [tab, setTab] = useState<'search' | 'url' | 'library'>('search');
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'deezer' | 'itunes' | 'library'>('all');
  const [results, setResults] = useState<TrackRecord[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const [urlInput, setUrlInput] = useState('');
  const [urlResult, setUrlResult] = useState<{ parsed: ParsedUrlResult; resolvedTrack: TrackRecord | null } | null>(null);

  const [category, setCategory] = useState('all');
  const [newPlaylist, setNewPlaylist] = useState('');

  const categories = ['all', ...Array.from(new Set(botState.library.map((t) => t.category || 'general')))];
  const filteredLibrary = botState.library.filter((t) => category === 'all' || (t.category || 'general') === category);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setWarnings([]);
    try {
      const res = await fetch(`/api/music/search?q=${encodeURIComponent(query)}&source=${sourceFilter}`);
      const data = await res.json();
      setResults(data.results || []);
      setWarnings(data.warnings || []);
      onStateRefresh();
    } catch {
      setWarnings([lang === 'ar' ? 'تعذر الاتصال بخادم البحث.' : 'Failed to connect to search proxy.']);
    } finally {
      setLoading(false);
    }
  };

  const handleUrlCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/music/parse-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput.trim() }),
      });
      const data = await res.json();
      setUrlResult(data);
      onStateRefresh();
    } finally {
      setLoading(false);
    }
  };

  const createPlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylist.trim()) return;
    await fetch('/api/bot/playlists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newPlaylist.trim() }),
    });
    setNewPlaylist('');
    onStateRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1D2029] pb-5">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold text-[#F1F2F5]">
            {lang === 'ar' ? 'البحث القانوني والمكتبة الموسيقية' : 'Legal Discovery & Music Library'}
          </h2>
          <p className="text-sm text-[#989DA9]">
            {lang === 'ar'
              ? 'بحث فعلي عبر Deezer وiTunes وروابط المصادر الرسمية، بدون أي استخراج مخالف من YouTube.'
              : 'Live search across Deezer, iTunes, and licensed catalog references — zero unauthorized YouTube extraction.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0E1015] border border-[#232630] rounded-lg shrink-0">
          {(
            [
              ['search', lang === 'ar' ? 'بالاسم' : 'By Name'],
              ['url', lang === 'ar' ? 'بالرابط' : 'By Link'],
              ['library', lang === 'ar' ? 'المكتبة' : 'Library'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === id ? 'bg-[#DC2626] text-white' : 'text-[#989DA9] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'search' && (
        <div className="space-y-6">
          <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#787E8C] absolute top-1/2 -translate-y-1/2 start-3.5" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'اكتب اسم الأغنية أو الفنان (مثال: Fairuz, Daft Punk, Hans Zimmer)...' : 'Search song or artist (e.g. Daft Punk, Hans Zimmer)...'}
                className="w-full ps-10 pe-4 py-2.5 rounded-lg bg-[#0E1015] border border-[#232630] text-sm text-[#E8E9EC] focus:outline-none focus:border-[#DC2626]"
              />
            </div>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as any)}
              className="px-3.5 py-2.5 rounded-lg bg-[#0E1015] border border-[#232630] text-sm text-[#E8E9EC] focus:outline-none focus:border-[#DC2626]"
            >
              <option value="all">{lang === 'ar' ? 'جميع المصادر الرسمية' : 'All Official Sources'}</option>
              <option value="deezer">Deezer</option>
              <option value="itunes">iTunes</option>
              <option value="library">{lang === 'ar' ? 'المكتبة المحلية' : 'Licensed Library'}</option>
            </select>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {loading ? (lang === 'ar' ? 'جارٍ البحث...' : 'Searching...') : lang === 'ar' ? 'بحث' : 'Search'}
            </button>
          </form>

          {warnings.length > 0 && (
            <div className="p-3.5 rounded-lg bg-[#1A1315] border border-[#452126] text-xs text-[#FCA5A5] space-y-1">
              {warnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
          )}

          {results.length === 0 ? (
            <div className="py-12 text-center border border-[#1D2029] rounded-xl text-sm text-[#989DA9]">
              {lang === 'ar'
                ? 'ابدأ بكتابة اسم أغنية أو فنان لعرض نتائج البحث الحقيقية مع مدة الأغنية ومصدرها الرسمي.'
                : 'Enter a song or artist name above to load real results with durations and official links.'}
            </div>
          ) : (
            <div className="overflow-x-auto border border-[#232630] rounded-xl">
              <table className="w-full text-sm">
                <thead className="bg-[#0E1015] border-b border-[#232630] text-xs text-[#989DA9]">
                  <tr>
                    <th className="text-start py-3 px-4 font-medium">{lang === 'ar' ? 'الأغنية' : 'Track'}</th>
                    <th className="text-start py-3 px-4 font-medium">{lang === 'ar' ? 'الفنان' : 'Artist'}</th>
                    <th className="text-start py-3 px-4 font-medium">{lang === 'ar' ? 'المصدر' : 'Source'}</th>
                    <th className="text-end py-3 px-4 font-medium">{lang === 'ar' ? 'المدة' : 'Duration'}</th>
                    <th className="text-end py-3 px-4 font-medium">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A1D26]">
                  {results.map((track) => {
                    const isFav = botState.favorites.some((f) => f.track_id === track.track_id);
                    return (
                      <tr key={track.track_id} className="hover:bg-[#11131A] transition-colors">
                        <td className="py-3 px-4 font-medium text-[#F1F2F5] max-w-[260px] truncate">{track.title}</td>
                        <td className="py-3 px-4 text-[#989DA9] max-w-[200px] truncate">{track.artist}</td>
                        <td className="py-3 px-4 text-xs text-[#989DA9] font-mono">{track.source.toUpperCase()}</td>
                        <td className="py-3 px-4 text-end text-xs text-[#989DA9] font-mono tabular-nums">
                          {formatTime(track.duration)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => onPlayTrack(track)}
                              className="p-2 rounded-md bg-[#DC2626] hover:bg-[#EF4444] text-white transition-colors"
                              title={lang === 'ar' ? 'تشغيل' : 'Play'}
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => onEnqueueTrack(track)}
                              className="px-2.5 py-1.5 rounded-md bg-[#14171F] hover:bg-[#232734] text-xs text-[#E8E9EC]"
                            >
                              {lang === 'ar' ? 'انتظار' : 'Queue'}
                            </button>
                            <button
                              onClick={() => onToggleFavorite(track)}
                              className={`p-2 rounded-md transition-colors ${
                                isFav ? 'text-[#EF4444] bg-[#DC2626]/15' : 'text-[#989DA9] bg-[#14171F] hover:text-white'
                              }`}
                            >
                              <Heart className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                            </button>
                            {track.source_url && /^https?:\/\//i.test(track.source_url) && (
                              <a
                                href={track.source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="p-2 rounded-md bg-[#14171F] text-[#989DA9] hover:text-white"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'url' && (
        <div className="space-y-6">
          <form onSubmit={handleUrlCheck} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 text-[#787E8C] absolute top-1/2 -translate-y-1/2 start-3.5" />
              <input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://open.spotify.com/track/...  |  https://www.deezer.com/track/3135556"
                dir="ltr"
                className="w-full ps-10 pe-4 py-2.5 rounded-lg bg-[#0E1015] border border-[#232630] text-sm font-mono text-[#E8E9EC] focus:outline-none focus:border-[#DC2626]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {lang === 'ar' ? 'تحقق من الرابط' : 'Verify Link'}
            </button>
          </form>

          {urlResult && (
            <div className="bg-[#0B0C10] border border-[#232630] rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-[#F1F2F5]">
                    {urlResult.parsed.valid ? urlResult.parsed.platform : lang === 'ar' ? 'رابط غير صالح أو محظور' : 'Invalid or Blocked URL'}
                  </h3>
                  <p className="text-xs text-[#989DA9] font-mono">
                    {urlResult.parsed.item_type} · {urlResult.parsed.reason}
                  </p>
                </div>
                {urlResult.parsed.valid && urlResult.parsed.url && (
                  <a
                    href={urlResult.parsed.url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-white text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'فتح المصدر الرسمي' : 'Open Official Source'}</span>
                  </a>
                )}
              </div>

              {urlResult.resolvedTrack && (
                <div className="pt-4 border-t border-[#1D2029] flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-[#F1F2F5]">{urlResult.resolvedTrack.title}</div>
                    <div className="text-xs text-[#989DA9]">
                      {urlResult.resolvedTrack.artist} · {formatTime(urlResult.resolvedTrack.duration)} · {urlResult.resolvedTrack.license}
                    </div>
                  </div>
                  <button
                    onClick={() => onPlayTrack(urlResult.resolvedTrack!)}
                    className="px-4 py-2 rounded-lg bg-[#14171F] hover:bg-[#DC2626] text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تشغيل المعاينة' : 'Play Preview'}</span>
                  </button>
                </div>
              )}

              {urlResult.parsed.valid && !urlResult.parsed.supports_direct_stream && (
                <p className="text-xs text-[#989DA9]">
                  {lang === 'ar'
                    ? 'يلتزم AVIX MUSIC بشروط هذه المنصة ولا يقوم بسحب الصوت منها بطرق غير مصرح بها.'
                    : 'AVIX MUSIC respects platform terms and does not extract audio streams unlawfully.'}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'library' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#0E1015] border border-[#232630] text-[#989DA9] hover:text-white'
                }`}
              >
                {cat === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredLibrary.map((item) => (
              <div key={item.track_id} className="bg-[#0B0C10] border border-[#232630] rounded-xl p-5 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-[#989DA9] font-mono">{item.category} · {formatTime(item.duration)}</div>
                  <h4 className="text-base font-semibold text-[#F1F2F5] truncate">{item.title}</h4>
                  <p className="text-xs text-[#989DA9] truncate">{item.artist}</p>
                  <p className="text-[11px] text-[#707685] truncate">{item.license}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => onPlayTrack(item)}
                    className="p-2 rounded-lg bg-[#14171F] hover:bg-[#DC2626] text-white transition-colors"
                  >
                    <Play className="w-4 h-4" />
                  </button>
                  {item.source_url && /^https?:\/\//i.test(item.source_url) && (
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 rounded-lg bg-[#14171F] text-[#989DA9] hover:text-white transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-6 border-t border-[#1D2029] space-y-4">
            <h3 className="text-base font-semibold text-[#F1F2F5]">
              {lang === 'ar' ? 'قوائم التشغيل المحفوظة' : 'Saved Playlists'}
            </h3>
            <form onSubmit={createPlaylist} className="flex gap-2 max-w-md">
              <input
                value={newPlaylist}
                onChange={(e) => setNewPlaylist(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم قائمة تشغيل جديدة...' : 'New playlist name...'}
                className="flex-1 px-3.5 py-2 rounded-lg bg-[#0E1015] border border-[#232630] text-sm text-[#E8E9EC] focus:outline-none focus:border-[#DC2626]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-white text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إنشاء' : 'Create'}</span>
              </button>
            </form>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {botState.playlists.map((pl) => (
                <div key={pl.id} className="p-4 rounded-xl bg-[#0B0C10] border border-[#232630] space-y-1">
                  <div className="text-sm font-medium text-[#F1F2F5] truncate">{pl.name}</div>
                  <div className="text-xs text-[#989DA9] truncate">{pl.description || (lang === 'ar' ? 'قائمة مخصصة' : 'Custom playlist')}</div>
                  <div className="text-[11px] text-[#707685] font-mono tabular-nums">{pl.created_at}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
