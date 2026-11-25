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
    <footer className="mt-8 border-t border-slate-200/80 bg-white/75 py-5 backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:px-6">
        <div className="font-mono-tech flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
          <span>
            © {year} {compliance.copyrightOwner} · {compliance.siteName}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <a
            href={compliance.icpUrl || 'https://beian.miit.gov.cn/'}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-sky-600"
          >
            {compliance.icpNumber}
          </a>

          {compliance.showPsb && compliance.psbNumber ? (
            <a
              href={psbHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-sky-600"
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
          ) : null}
        </div>
      </div>

      <p className="mx-auto mt-2 max-w-6xl px-4 text-[11px] text-slate-400 sm:px-6">
        项目插画由 Gemini 生成，平泽唯立绘为 Stable Diffusion 生成的 AI 同人作品。
      </p>
    </footer>
  );
}
