import type { SiteComplianceConfig } from '@viikly/shared';

interface ComplianceFooterProps {
  compliance: SiteComplianceConfig;
}

export function ComplianceFooter({ compliance }: ComplianceFooterProps) {
  const year = new Date().getFullYear();
  const psbHref = compliance.psbCode
    ? `https://beian.mps.gov.cn/#/query/webSearch?code=${encodeURIComponent(compliance.psbCode)}`
    : 'https://beian.mps.gov.cn/';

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
          href={compliance.icpUrl || 'https://beian.miit.gov.cn/'}
          target="_blank"
          rel="noopener noreferrer"
          className="transition-colors hover:text-sky-700"
        >
          {compliance.icpNumber}
        </a>

        {compliance.showPsb && compliance.psbNumber ? (
          <>
            <span aria-hidden="true" className="hidden text-slate-300 sm:inline">
              |
            </span>
            <a
              href={psbHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-sky-700"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5 text-sky-600"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M12 2L4 5.5v6c0 5 3.4 9.6 8 10.8 4.6-1.2 8-5.8 8-10.8v-6L12 2z" />
                <circle cx="12" cy="11" r="2.2" />
              </svg>
              <span>{compliance.psbNumber}</span>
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
