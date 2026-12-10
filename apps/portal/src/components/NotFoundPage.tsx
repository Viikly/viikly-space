import { ArrowLeft, Compass } from 'lucide-react';
import { useEffect } from 'react';
import { SkyWaterCanvas } from './SkyWaterCanvas';

export function NotFoundPage() {
  useEffect(() => {
    document.title = '404 · 页面未找到 | Viikly Space';
  }, []);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-5">
      <SkyWaterCanvas skyTheme="clear" />

      <main className="portal-bookmark relative z-10 w-full max-w-md rounded-3xl px-7 py-9 text-center">
        <div className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white/90 px-3.5 py-1 text-[11px] font-semibold tracking-widest text-sky-700">
          <Compass className="h-3.5 w-3.5 text-sky-500" />
          <span>404 · ROUTE NOT FOUND</span>
        </div>

        <h1 className="font-editorial mt-5 text-3xl font-bold tracking-[0.02em] text-slate-900 [text-wrap:balance] sm:text-4xl">
          迷失在晴空水镜之外
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 [text-wrap:balance]">
          当前访问的路径尚未建立航线坐标，不妨返回首页继续探索子域名门户。
        </p>

        <a
          href="/"
          className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-full bg-sky-500 px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-sky-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>返回 Viikly Space 首页</span>
        </a>
      </main>
    </div>
  );
}
