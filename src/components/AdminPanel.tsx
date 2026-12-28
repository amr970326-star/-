import React, { useEffect, useState } from 'react';
import { Save, ExternalLink, Trash2, Plus, ShieldCheck } from 'lucide-react';
import { BotState, Lang, VoiceStatusResult } from '../types';

interface AdminPanelProps {
  botState: BotState;
  lang: Lang;
  onStateUpdate: (next: BotState) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ botState, lang, onStateUpdate }) => {
  const [form, setForm] = useState(botState.settings);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [usernameCheck, setUsernameCheck] = useState<{ formatValid: boolean; noteAr: string; noteEn: string; botFatherUrl: string } | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatusResult | null>(null);

  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackArtist, setNewTrackArtist] = useState('');
  const [newTrackCategory, setNewTrackCategory] = useState('electronic');
  const [newTrackUrl, setNewTrackUrl] = useState('');

  useEffect(() => {
    setForm(botState.settings);
  }, [botState.settings]);

  useEffect(() => {
    void fetch('/api/voice/status')
      .then((r) => r.json())
      .then((data) => setVoiceStatus(data))
      .catch(() => null);
  }, []);

  const saveSettings = async () => {
    setSaving(true);
    setSavedNotice(false);
    try {
      const res = await fetch('/api/bot/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const updated = await res.json();
      onStateUpdate(updated);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const checkUsername = async () => {
    const res = await fetch(`/api/bot/check-username?username=${encodeURIComponent(form.bot_username_target)}`);
    setUsernameCheck(await res.json());
  };

  const toggleBan = async (userId: number, nextBanned: boolean) => {
    const res = await fetch(`/api/bot/users/${userId}/ban`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ banned: nextBanned }),
    });
    if (res.ok) onStateUpdate(await res.json());
  };

  const toggleRole = async (userId: number, role: 'admin' | 'user') => {
    const res = await fetch(`/api/bot/users/${userId}/role`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
    if (res.ok) onStateUpdate(await res.json());
  };

  const addLibraryTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTrackTitle.trim() || !newTrackArtist.trim()) return;
    const res = await fetch('/api/bot/library', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: newTrackTitle,
        artist: newTrackArtist,
        category: newTrackCategory,
        source_url: newTrackUrl,
      }),
    });
    if (res.ok) {
      onStateUpdate(await res.json());
      setNewTrackTitle('');
      setNewTrackArtist('');
      setNewTrackUrl('');
    }
  };

  const removeLibraryTrack = async (trackId: string) => {
    const res = await fetch(`/api/bot/library/${encodeURIComponent(trackId)}`, { method: 'DELETE' });
    if (res.ok) onStateUpdate(await res.json());
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#1D2029] pb-5">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold text-[#F1F2F5]">
            {lang === 'ar' ? 'لوحة تحكم المدير وإدارة الهوية' : 'Admin Dashboard & Bot Identity'}
          </h2>
          <p className="text-sm text-[#989DA9]">
            {lang === 'ar'
              ? 'في بوت Python الفعلي تُحمى هذه اللوحة برقم Telegram User ID للمدير (ADMIN_IDS).'
              : 'In the production Python bot, this panel is strictly gated by Telegram numeric User IDs (ADMIN_IDS).'}
          </p>
        </div>
        <button
          onClick={saveSettings}
          disabled={saving}
          className="px-4 py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] disabled:opacity-50 text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>{savedNotice ? (lang === 'ar' ? 'تم الحفظ' : 'Saved') : lang === 'ar' ? 'حفظ الإعدادات' : 'Save Settings'}</span>
        </button>
      </div>

      {/* Real Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: lang === 'ar' ? 'المستخدمون' : 'Users', val: botState.users.length },
          { label: lang === 'ar' ? 'المجموعات' : 'Groups', val: botState.stats.groups_connected },
          { label: lang === 'ar' ? 'عمليات البحث' : 'Searches', val: botState.stats.searches_count },
          { label: lang === 'ar' ? 'مرات التشغيل' : 'Plays', val: botState.stats.plays_count },
        ].map((item) => (
          <div key={item.label} className="bg-[#0B0C10] border border-[#232630] rounded-xl p-5 space-y-1">
            <div className="text-xs text-[#989DA9]">{item.label}</div>
            <div className="text-3xl font-semibold text-[#F1F2F5] font-mono tabular-nums">{item.val}</div>
          </div>
        ))}
      </div>

      {/* Identity & Welcome Messages */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0B0C10] border border-[#232630] rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#F1F2F5]">
            {lang === 'ar' ? 'هوية البوت وإرشادات BotFather' : 'Bot Identity & BotFather'}
          </h3>

          <label className="space-y-1.5 block">
            <span className="text-xs text-[#989DA9]">{lang === 'ar' ? 'اسم البوت' : 'Bot Display Name'}</span>
            <input
              value={form.bot_display_name}
              onChange={(e) => setForm({ ...form, bot_display_name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#14171F] border border-[#232630] text-sm text-[#E8E9EC] focus:outline-none focus:border-[#DC2626]"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs text-[#989DA9]">{lang === 'ar' ? 'وصف البوت' : 'Bot Description'}</span>
            <textarea
              rows={2}
              value={form.bot_description}
              onChange={(e) => setForm({ ...form, bot_description: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#14171F] border border-[#232630] text-sm text-[#E8E9EC] focus:outline-none focus:border-[#DC2626]"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs text-[#989DA9] block">
              {lang === 'ar' ? 'اسم المستخدم المستهدف (@username)' : 'Target @username'}
            </span>
            <div className="flex gap-2">
              <input
                dir="ltr"
                value={form.bot_username_target}
                onChange={(e) => setForm({ ...form, bot_username_target: e.target.value })}
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#14171F] border border-[#232630] text-sm font-mono text-[#E8E9EC] focus:outline-none focus:border-[#DC2626]"
              />
              <button
                type="button"
                onClick={checkUsername}
                className="px-4 py-2 rounded-lg bg-[#1D202A] hover:bg-[#2A2E3B] text-xs text-white whitespace-nowrap shrink-0"
              >
                {lang === 'ar' ? 'فحص الصيغة' : 'Check Format'}
              </button>
            </div>
            {usernameCheck && (
              <div className="p-3 rounded-lg bg-[#14171F] border border-[#232630] text-xs text-[#989DA9] space-y-2">
                <p className={usernameCheck.formatValid ? 'text-[#E8E9EC]' : 'text-[#FCA5A5]'}>
                  {lang === 'ar' ? usernameCheck.noteAr : usernameCheck.noteEn}
                </p>
                <a
                  href={usernameCheck.botFatherUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#EF4444] hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'فتح @BotFather على Telegram' : 'Open @BotFather'}</span>
                </a>
              </div>
            )}
          </div>
        </div>

        <div className="bg-[#0B0C10] border border-[#232630] rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#F1F2F5]">
            {lang === 'ar' ? 'رسالة الترحيب والمصادر الرسمية' : 'Welcome Copy & Sources'}
          </h3>

          <label className="space-y-1.5 block">
            <span className="text-xs text-[#989DA9]">{lang === 'ar' ? 'رسالة الترحيب (العربية)' : 'Welcome Message (Arabic)'}</span>
            <textarea
              rows={3}
              value={form.welcome_message_ar}
              onChange={(e) => setForm({ ...form, welcome_message_ar: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#14171F] border border-[#232630] text-sm text-[#E8E9EC] focus:outline-none focus:border-[#DC2626]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {(
              [
                ['source_itunes_enabled', 'iTunes Search API'],
                ['source_deezer_enabled', 'Deezer Public API'],
                ['source_jamendo_enabled', 'Jamendo CC API'],
                ['source_library_enabled', lang === 'ar' ? 'المكتبة المرخصة' : 'Licensed Library'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[#14171F] border border-[#232630] text-xs cursor-pointer">
                <span className="text-[#E8E9EC] truncate">{label}</span>
                <input
                  type="checkbox"
                  checked={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                  className="accent-[#DC2626] w-4 h-4 shrink-0"
                />
              </label>
            ))}
          </div>

          {voiceStatus && (
            <div className="pt-2 border-t border-[#1D2029] text-xs text-[#989DA9] space-y-1">
              <div className="flex items-center gap-2 text-[#E8E9EC] font-medium">
                <ShieldCheck className="w-4 h-4 text-[#DC2626]" />
                <span>
                  FFmpeg: {voiceStatus.ffmpegInstalled ? (lang === 'ar' ? 'متاح على الخادم' : 'Installed') : lang === 'ar' ? 'غير متوفر' : 'Missing'}
                </span>
              </div>
              <p className="leading-relaxed">{lang === 'ar' ? voiceStatus.noteAr : voiceStatus.noteEn}</p>
            </div>
          )}
        </div>
      </div>

      {/* Users & Roles */}
      <div className="bg-[#0B0C10] border border-[#232630] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1D2029]">
          <h3 className="text-base font-semibold text-[#F1F2F5]">
            {lang === 'ar' ? 'إدارة المستخدمين وصلاحيات المديرين' : 'Users & Admin Permissions'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#0E1015] border-b border-[#1D2029] text-xs text-[#989DA9]">
              <tr>
                <th className="text-start py-3 px-6 font-medium">User ID</th>
                <th className="text-start py-3 px-6 font-medium">{lang === 'ar' ? 'الاسم' : 'Name'}</th>
                <th className="text-start py-3 px-6 font-medium">{lang === 'ar' ? 'الصلاحية' : 'Role'}</th>
                <th className="text-start py-3 px-6 font-medium">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="text-end py-3 px-6 font-medium">{lang === 'ar' ? 'إدارة' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A1D26]">
              {botState.users.map((u) => (
                <tr key={u.user_id}>
                  <td className="py-3 px-6 font-mono text-xs text-[#989DA9] tabular-nums">{u.user_id}</td>
                  <td className="py-3 px-6 text-[#F1F2F5]">
                    {u.full_name} <span className="text-xs text-[#787E8C]">@{u.username}</span>
                  </td>
                  <td className="py-3 px-6 text-xs font-mono text-[#E8E9EC]">{u.role}</td>
                  <td className="py-3 px-6 text-xs">
                    {u.is_banned ? (
                      <span className="text-[#EF4444]">{lang === 'ar' ? 'محظور' : 'Banned'}</span>
                    ) : (
                      <span className="text-[#989DA9]">{lang === 'ar' ? 'نشط' : 'Active'}</span>
                    )}
                  </td>
                  <td className="py-3 px-6">
                    {u.role !== 'super_admin' && (
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => toggleRole(u.user_id, u.role === 'admin' ? 'user' : 'admin')}
                          className="px-2.5 py-1 rounded-md bg-[#14171F] hover:bg-[#232734] text-xs text-[#E8E9EC]"
                        >
                          {u.role === 'admin' ? (lang === 'ar' ? 'إزالة إشراف' : 'Demote') : lang === 'ar' ? 'ترقية مدير' : 'Make Admin'}
                        </button>
                        <button
                          onClick={() => toggleBan(u.user_id, !u.is_banned)}
                          className="px-2.5 py-1 rounded-md bg-[#14171F] hover:bg-[#DC2626] text-xs text-[#E8E9EC]"
                        >
                          {u.is_banned ? (lang === 'ar' ? 'فك الحظر' : 'Unban') : lang === 'ar' ? 'حظر' : 'Ban'}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Licensed Library Manager & Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0B0C10] border border-[#232630] rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#F1F2F5]">
            {lang === 'ar' ? 'إدارة المكتبة المرخصة' : 'Licensed Library Manager'}
          </h3>
          <form onSubmit={addLibraryTrack} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              value={newTrackTitle}
              onChange={(e) => setNewTrackTitle(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم العمل' : 'Track title'}
              className="px-3 py-2 rounded-lg bg-[#14171F] border border-[#232630] text-xs text-[#E8E9EC]"
            />
            <input
              value={newTrackArtist}
              onChange={(e) => setNewTrackArtist(e.target.value)}
              placeholder={lang === 'ar' ? 'الفنان' : 'Artist'}
              className="px-3 py-2 rounded-lg bg-[#14171F] border border-[#232630] text-xs text-[#E8E9EC]"
            />
            <input
              value={newTrackCategory}
              onChange={(e) => setNewTrackCategory(e.target.value)}
              placeholder={lang === 'ar' ? 'التصنيف (arabic / ambient)' : 'Category'}
              className="px-3 py-2 rounded-lg bg-[#14171F] border border-[#232630] text-xs text-[#E8E9EC]"
            />
            <input
              dir="ltr"
              value={newTrackUrl}
              onChange={(e) => setNewTrackUrl(e.target.value)}
              placeholder="https://www.jamendo.com/..."
              className="px-3 py-2 rounded-lg bg-[#14171F] border border-[#232630] text-xs font-mono text-[#E8E9EC]"
            />
            <button
              type="submit"
              className="sm:col-span-2 py-2 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-white text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إضافة إلى المكتبة' : 'Add Track'}</span>
            </button>
          </form>

          <div className="divide-y divide-[#1A1D26] max-h-56 overflow-y-auto">
            {botState.library.map((t) => (
              <div key={t.track_id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-[#E8E9EC]">
                  {t.title} — <span className="text-[#989DA9]">{t.artist}</span>
                </span>
                <button onClick={() => removeLibraryTrack(t.track_id)} className="text-[#989DA9] hover:text-[#EF4444]">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#0B0C10] border border-[#232630] rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#F1F2F5]">
            {lang === 'ar' ? 'سجل العمليات والأخطاء' : 'Activity & Error Log'}
          </h3>
          <div className="divide-y divide-[#1A1D26] max-h-72 overflow-y-auto font-mono text-[11px]">
            {botState.logs.map((log) => (
              <div key={log.id} className="py-2 space-y-0.5">
                <div className="flex items-center justify-between text-[#989DA9]">
                  <span>
                    [{log.level}] {log.module}
                  </span>
                  <span className="tabular-nums">{log.created_at.slice(11, 19)}</span>
                </div>
                <div className="text-[#E8E9EC] font-sans text-xs">{log.message}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
