import React, { useEffect, useState } from 'react';
import { Download, Copy, Check, PlayCircle, FileCode2 } from 'lucide-react';
import { Lang } from '../types';

interface FileEntry {
  path: string;
  size: number;
  binary: boolean;
}

interface ProjectExplorerProps {
  lang: Lang;
}

export const ProjectExplorer: React.FC<ProjectExplorerProps> = ({ lang }) => {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('bot.py');
  const [content, setContent] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const [testRunning, setTestRunning] = useState(false);
  const [testResult, setTestResult] = useState<{ passed: boolean; durationMs: number; output: string } | null>(null);

  useEffect(() => {
    void fetch('/api/project/files')
      .then((r) => r.json())
      .then((data) => {
        const list = (data.files || []) as FileEntry[];
        setFiles(list);
        if (list.length > 0) {
          const preferred = list.find((f) => f.path === 'bot.py') || list[0];
          setSelectedPath(preferred.path);
        }
      });
  }, []);

  useEffect(() => {
    if (!selectedPath) return;
    void fetch(`/api/project/file?path=${encodeURIComponent(selectedPath)}`)
      .then((r) => r.json())
      .then((data) => setContent(data.content || ''));
  }, [selectedPath]);

  const copyCode = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const runTests = async () => {
    setTestRunning(true);
    try {
      const res = await fetch('/api/project/run-tests', { method: 'POST' });
      setTestResult(await res.json());
    } finally {
      setTestRunning(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#1D2029] pb-5">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold text-[#F1F2F5]">
            {lang === 'ar' ? 'ملفات مشروع Python والتشغيل على Windows' : 'Python Bot Source & Windows Setup'}
          </h2>
          <p className="text-sm text-[#989DA9]">
            {lang === 'ar'
              ? 'جميع ملفات بوت AVIX MUSIC الكاملة جاهزة للعرض والاختبار والتحميل كملف ZIP واحد.'
              : 'Every real Python bot file is included below — inspect, run the live unittest suite, or download the complete ZIP package.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={runTests}
            disabled={testRunning}
            className="px-4 py-2.5 rounded-lg bg-[#14171F] hover:bg-[#1E222E] border border-[#2A2E3B] text-[#E8E9EC] text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <PlayCircle className="w-4 h-4 text-[#DC2626]" />
            <span>{testRunning ? (lang === 'ar' ? 'جارٍ الاختبار...' : 'Running...') : lang === 'ar' ? 'تشغيل اختبارات Python' : 'Run Python Tests'}</span>
          </button>
          <a
            href="/api/project/download"
            className="px-4 py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تحميل المشروع ZIP' : 'Download ZIP'}</span>
          </a>
        </div>
      </div>

      {testResult && (
        <div className={`p-5 rounded-xl border space-y-2 ${testResult.passed ? 'bg-[#0C1210] border-[#1F3A2F]' : 'bg-[#191012] border-[#4B1D24]'}`}>
          <div className="flex items-center justify-between text-xs font-mono">
            <span className={testResult.passed ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'}>
              {testResult.passed ? 'ALL TESTS PASSED' : 'TEST FAILURE'}
            </span>
            <span className="text-[#989DA9] tabular-nums">{testResult.durationMs} ms</span>
          </div>
          <pre dir="ltr" className="text-xs font-mono text-[#E8E9EC] whitespace-pre-wrap overflow-x-auto max-h-56">
            {testResult.output}
          </pre>
        </div>
      )}

      {/* Code Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#232630] rounded-xl overflow-hidden bg-[#0B0C10]">
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-e border-[#232630] max-h-[520px] overflow-y-auto">
          <div className="px-4 py-3 border-b border-[#1D2029] text-xs font-mono text-[#989DA9]">
            avix-music-bot/ ({files.length})
          </div>
          <div className="divide-y divide-[#161922]">
            {files.map((file) => (
              <button
                key={file.path}
                onClick={() => setSelectedPath(file.path)}
                className={`w-full px-4 py-2.5 text-start flex items-center justify-between gap-2 text-xs font-mono transition-colors ${
                  selectedPath === file.path
                    ? 'bg-[#DC2626]/15 text-[#F1F2F5]'
                    : 'text-[#989DA9] hover:bg-[#12151C] hover:text-[#E8E9EC]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[#DC2626]" />
                  <span className="truncate" dir="ltr">{file.path}</span>
                </span>
                <span className="text-[10px] text-[#6D7382] tabular-nums shrink-0">
                  {(file.size / 1024).toFixed(1)}KB
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 flex flex-col">
          <div className="px-4 py-2.5 border-b border-[#1D2029] bg-[#0E1015] flex items-center justify-between">
            <span className="text-xs font-mono text-[#E8E9EC]" dir="ltr">
              avix-music-bot/{selectedPath}
            </span>
            <button
              onClick={copyCode}
              className="px-3 py-1 rounded-md bg-[#14171F] hover:bg-[#232734] text-xs text-[#E8E9EC] flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#86EFAC]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (lang === 'ar' ? 'تم النسخ' : 'Copied') : lang === 'ar' ? 'نسخ' : 'Copy'}</span>
            </button>
          </div>
          <pre
            dir="ltr"
            className="flex-1 p-5 text-xs leading-relaxed font-mono text-[#D5D8E0] overflow-auto max-h-[470px] bg-[#07080B]"
          >
            {content}
          </pre>
        </div>
      </div>

      {/* Honest Free Hosting Comparison */}
      <div className="bg-[#0B0C10] border border-[#232630] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1D2029] space-y-1">
          <h3 className="text-base font-semibold text-[#F1F2F5]">
            {lang === 'ar' ? 'مقارنة صادقة لخيارات الاستضافة المجانية والحدود الفعلية' : 'Honest Free Hosting Limits & Sleep Behavior'}
          </h3>
          <p className="text-xs text-[#989DA9]">
            {lang === 'ar'
              ? 'الخطط المجانية لا تضمن عادةً تشغيلاً مستمراً 24/7 دون قيود أو نوم تلقائي. اختبر محلياً على Windows أولاً.'
              : 'Free tiers rarely guarantee uninterrupted 24/7 uptime without sleep or credit limits. Test locally on Windows first.'}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#0E1015] border-b border-[#1D2029] text-xs text-[#989DA9]">
              <tr>
                <th className="text-start py-3 px-6 font-medium">{lang === 'ar' ? 'المنصة' : 'Provider'}</th>
                <th className="text-start py-3 px-6 font-medium">{lang === 'ar' ? 'الحدود المجانية' : 'Free Tier Limits'}</th>
                <th className="text-start py-3 px-6 font-medium">{lang === 'ar' ? 'النوم التلقائي' : 'Auto Sleep'}</th>
                <th className="text-start py-3 px-6 font-medium">{lang === 'ar' ? 'التقييم لبوت Telegram' : 'Suitability'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A1D26] text-xs text-[#E8E9EC]">
              <tr>
                <td className="py-3 px-6 font-medium">Oracle Cloud Free Tier</td>
                <td className="py-3 px-6 text-[#989DA9]">{lang === 'ar' ? 'خادم VPS مجاني (يتطلب بطاقة للتحقق)' : 'Always-free VPS (card verification required)'}</td>
                <td className="py-3 px-6 text-[#989DA9]">{lang === 'ar' ? 'لا ينام تلقائياً' : 'No auto-sleep'}</td>
                <td className="py-3 px-6">{lang === 'ar' ? 'الأفضل للاستمرار 24/7' : 'Best free 24/7 option'}</td>
              </tr>
              <tr>
                <td className="py-3 px-6 font-medium">Render</td>
                <td className="py-3 px-6 text-[#989DA9]">{lang === 'ar' ? 'Web Service مجاني؛ Worker مدفوع' : 'Free Web Service; paid Background Worker'}</td>
                <td className="py-3 px-6 text-[#FCA5A5]">{lang === 'ar' ? 'ينام بعد ~15 دقيقة خمول' : 'Sleeps after ~15 min idle'}</td>
                <td className="py-3 px-6 text-[#989DA9]">{lang === 'ar' ? 'للاختبار فقط' : 'Testing only'}</td>
              </tr>
              <tr>
                <td className="py-3 px-6 font-medium">Railway</td>
                <td className="py-3 px-6 text-[#989DA9]">{lang === 'ar' ? 'رصيد تجريبي محدود' : 'Limited trial credits'}</td>
                <td className="py-3 px-6 text-[#FCA5A5]">{lang === 'ar' ? 'يتوقف عند نفاد الرصيد' : 'Stops when credits run out'}</td>
                <td className="py-3 px-6 text-[#989DA9]">{lang === 'ar' ? 'مؤقت' : 'Temporary'}</td>
              </tr>
              <tr>
                <td className="py-3 px-6 font-medium">Fly.io</td>
                <td className="py-3 px-6 text-[#989DA9]">{lang === 'ar' ? 'حصة تجريبية/منخفضة جداً' : 'Strict allowance / pay-as-you-go'}</td>
                <td className="py-3 px-6 text-[#989DA9]">{lang === 'ar' ? 'حسب إعدادات الآلة والرصيد' : 'Depends on machine config'}</td>
                <td className="py-3 px-6 text-[#989DA9]">{lang === 'ar' ? 'متوسط' : 'Moderate'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
