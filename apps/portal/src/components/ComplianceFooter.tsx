import type { SiteComplianceConfig } from '@viikly/shared';

interface ComplianceFooterProps {
  compliance: SiteComplianceConfig;
}

export function ComplianceFooter({ compliance }: ComplianceFooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-10 mt-10 flex w-full flex-col items-center gap-1.5 px-4 pb-6">
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-2xl border border-white/85 bg-white/72 px-5 py-2.5 text-xs text-slate-600 shadow-[0_10px_30px_-18px_rgba(14,116,184,0.3)] backdrop-blur-lg sm:rounded-full">
        <span>
          © {year} {compliance.copyrightOwner} · {compliance.siteName}
        </span>

        <span aria-hidden="true" className="hidden text-slate-300 sm:inline">
          |
        </span>

        <a
          href="https://me.viikly.com"
          className="transition-colors hover:text-sky-700"
        >
          me.viikly.com
        </a>

        {compliance.showOpenSourceLinks && compliance.openSourceUrl ? (
          <>
            <span aria-hidden="true" className="text-slate-300">
              |
            </span>
            <a
              href={compliance.openSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-sky-700"
            >
              Open Source · MIT
            </a>
          </>
        ) : null}
      </div>

      <p className="text-center text-[11px] text-slate-600/85 drop-shadow-[0_1px_4px_rgba(255,255,255,0.8)]">
        背景插画由 Gemini 生成，音乐由程序实时合成。
      </p>
    </footer>
  );
}
