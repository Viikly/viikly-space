import { ArrowLeft, Sparkles } from 'lucide-react';
import { AmbientSkyBackdrop } from './AmbientSkyBackdrop';

export function NotFoundPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-5">
      <AmbientSkyBackdrop />

      <div className="relative z-10 w-full max-w-lg rounded-3xl border border-sky-100 bg-white/95 p-8 text-center shadow-[0_24px_60px_-28px_rgba(14,165,233,0.28)] backdrop-blur-md">
        <span className="anime-skew inline-flex items-center bg-sky-500 px-4 py-1 text-xs font-semibold tracking-wider text-white">
          <span className="anime-unskew font-mono-tech inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            <span>404 · PAGE NOT FOUND</span>
          </span>
        </span>

        <h1 className="font-editorial mt-5 text-4xl font-bold tracking-[0.02em] text-slate-900">
          这里还没有收录任何档案
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          你访问的个人主页子路径不存在或已归档，请返回首页浏览作品企划与学习手记。
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a
            href="/"
            className="anime-btn-sweep anime-skew inline-flex items-center rounded-xl border border-sky-500 bg-sky-50 px-5 py-2.5 text-xs font-semibold text-sky-700"
          >
            <span className="anime-unskew inline-flex items-center gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>返回个人主页</span>
            </span>
          </a>

          <a
            href="https://viikly.com"
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-600 hover:border-sky-300 hover:text-sky-700"
          >
            前往 viikly.com
          </a>
        </div>
      </div>
    </div>
  );
}
