import { ArrowLeft, Sparkles } from 'lucide-react';
import { useEffect } from 'react';
import { readInitialSkyPreference, resolveEffectiveSkyMode } from '../../lib/skyTheme';
import { ObservatorySkyCanvas } from './ObservatorySkyCanvas';

export function NotFoundPage() {
  const skyMode = resolveEffectiveSkyMode(readInitialSkyPreference());

  useEffect(() => {
    document.title = '404 · 页面未找到 | Viikly';
  }, []);

  return (
    <div data-sky={skyMode} className="relative flex min-h-screen items-center justify-center px-5">
      <ObservatorySkyCanvas skyMode={skyMode} soundEnabled={false} />

      <main className="obs-glass-strong relative z-10 w-full max-w-lg rounded-3xl border p-8 text-center">
        <span className="anime-skew inline-flex items-center bg-sky-500 px-4 py-1 text-xs font-semibold tracking-wider text-white">
          <span className="anime-unskew font-mono-tech inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            <span>404 · PAGE NOT FOUND</span>
          </span>
        </span>

        <h1 className="font-editorial mt-5 text-3xl font-bold tracking-[0.02em] text-slate-900 [text-wrap:balance] sm:text-4xl">
          这里还没有收录任何档案
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 [text-wrap:balance]">
          你访问的个人主页子路径不存在或已归档，请返回首页浏览作品企划与学习手记。
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a
            href="/"
            className="anime-skew inline-flex min-h-[42px] items-center rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600"
          >
            <span className="anime-unskew inline-flex items-center gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>返回个人主页</span>
            </span>
          </a>

          <a
            href="https://viikly.com"
            className="inline-flex min-h-[42px] items-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:border-sky-300 hover:text-sky-700"
          >
            前往 viikly.com
          </a>
        </div>
      </main>
    </div>
  );
}
