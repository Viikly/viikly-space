import type { SiteComplianceConfig } from '@viikly/shared';

interface ComplianceFooterProps {
  compliance: SiteComplianceConfig;
}

export function ComplianceFooter({ compliance }: ComplianceFooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-8 border-t border-slate-200/80 bg-white/75 py-5 backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:px-6">
        <div className="font-mono-tech flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
          <span>
            © {year} {compliance.copyrightOwner} · {compliance.siteName}
          </span>
        </div>

        <div className="font-mono-tech flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
          <a href="https://viikly.com" className="transition-colors hover:text-sky-600">
            viikly.com
          </a>
          {compliance.showOpenSourceLinks && compliance.openSourceUrl ? (
            <a
              href={compliance.openSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-sky-600"
            >
              Open Source · MIT
            </a>
          ) : null}
        </div>
      </div>

      <p className="mx-auto mt-2 max-w-6xl px-4 text-[11px] text-slate-400 sm:px-6">
        项目插画由 Gemini 生成；看板娘立绘可由站长于后台自定义配置。
      </p>
    </footer>
  );
}
