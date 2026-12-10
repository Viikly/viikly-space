import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { SocialLinkItem } from '@viikly/shared';
import {
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  ExternalLink,
  GitBranch,
  Github,
  Globe,
  Mail,
  MessageSquare,
  Tv,
} from 'lucide-react';
import { buildPortalReturnUrl } from '../../lib/skyClock';

interface TransferGuideProps {
  socials: SocialLinkItem[];
  openSourceUrl?: string;
  hour: number;
}

function formatRepoLabel(url: string): string {
  try {
    const parsed = new URL(url);
    const trimmed = parsed.pathname.replace(/^\/+|\/+$/g, '');
    return trimmed || parsed.hostname;
  } catch {
    return url;
  }
}

function getTransferBadge(iconKey: string): { code: string; color: string } {
  const key = iconKey.toLowerCase();
  if (key.includes('github')) return { code: 'GH', color: '#0F172A' };
  if (key.includes('mail') || key.includes('email')) {
    return { code: 'ML', color: '#0EA5E9' };
  }
  if (key.includes('tv') || key.includes('bilibili')) {
    return { code: 'BL', color: '#EC4899' };
  }
  if (key.includes('code')) return { code: 'CD', color: '#6366F1' };
  if (key.includes('message')) return { code: 'MG', color: '#10B981' };
  return { code: 'LK', color: '#F59E0B' };
}

function renderSocialIcon(iconKey: string) {
  const key = iconKey.toLowerCase();
  if (key.includes('github')) return <Github className="h-4 w-4" />;
  if (key.includes('mail') || key.includes('email')) return <Mail className="h-4 w-4" />;
  if (key.includes('tv') || key.includes('bilibili')) return <Tv className="h-4 w-4" />;
  if (key.includes('code')) return <Code2 className="h-4 w-4" />;
  if (key.includes('message')) return <MessageSquare className="h-4 w-4" />;
  return <Globe className="h-4 w-4" />;
}

export function TransferGuide({
  socials,
  openSourceUrl,
  hour,
}: TransferGuideProps) {
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);

  useEffect(() => {
    if (!toastText) return undefined;
    const timer = window.setTimeout(() => {
      setToastText(null);
      setCopiedId(null);
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [toastText]);

  const handleCopy = async (item: SocialLinkItem) => {
    try {
      await navigator.clipboard.writeText(item.urlOrValue);
      setCopiedId(item.id);
      setToastText(`已复制 ${item.platform}：${item.urlOrValue}`);
    } catch {
      setToastText(`请手动复制：${item.urlOrValue}`);
    }
  };

  const portalUrl = buildPortalReturnUrl(hour);

  return (
    <>
      <div className="line-panel-wrap">
        <div className="line-panel overflow-hidden rounded-xl">
          {/* Amber Japanese Transfer Signage Header */}
          <div className="border-b border-amber-200/80 bg-amber-50/75 px-5 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span className="font-mono-tech text-[11px] font-extrabold tracking-[0.16em] text-amber-900">
                  のりかえ · 乘换案内
                </span>
              </div>
              <span className="font-mono-tech text-[10px] font-semibold text-amber-800/80">
                TRANSFER GUIDE
              </span>
            </div>
            <p className="mt-1 text-xs text-amber-900/75">
              由此站可换乘以下外部联络线路与主站航线
            </p>
          </div>

          <div className="flex flex-col gap-3 p-4 sm:p-5">
            {/* External Social / Contact Transfer Cards */}
            {socials.map((item) => {
              const badge = getTransferBadge(item.iconKey);
              const isCopy = item.actionType === 'COPY';
              const copied = copiedId === item.id;

              const inner = (
                <div className="flex w-full items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="font-mono-tech inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white shadow-2xs"
                      style={{ backgroundColor: badge.color }}
                    >
                      {badge.code}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900">
                          转乘 {item.platform} 线
                        </span>
                        <span className="text-slate-400">{renderSocialIcon(item.iconKey)}</span>
                      </div>
                      <p className="font-mono-tech truncate text-xs text-slate-500">
                        {item.handle}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-200 bg-amber-50/80 px-2.5 py-1 text-[11px] font-semibold text-amber-900 transition-colors group-hover:border-amber-400 group-hover:bg-amber-100/80">
                    {isCopy ? (
                      <>
                        {copied ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copied ? '已复制' : '复制'}</span>
                      </>
                    ) : (
                      <>
                        <span>出站</span>
                        <ExternalLink className="h-3 w-3" />
                      </>
                    )}
                  </span>
                </div>
              );

              if (isCopy) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleCopy(item)}
                    className="group flex w-full rounded-xl border border-amber-200/75 bg-white p-3.5 text-left transition-all hover:border-amber-400 hover:bg-amber-50/35"
                  >
                    {inner}
                  </button>
                );
              }

              return (
                <a
                  key={item.id}
                  href={item.urlOrValue}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex w-full rounded-xl border border-amber-200/75 bg-white p-3.5 text-left transition-all hover:border-amber-400 hover:bg-amber-50/35"
                >
                  {inner}
                </a>
              );
            })}

            {/* Optional Open Source Line Card */}
            {openSourceUrl ? (
              <a
                href={openSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 transition-all hover:border-sky-400 hover:bg-sky-50/50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="font-mono-tech inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-extrabold text-white">
                    MIT
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900">
                        开源线 · SOURCE CODE
                      </span>
                      <GitBranch className="h-3.5 w-3.5 text-slate-500" />
                    </div>
                    <p className="font-mono-tech truncate text-xs text-slate-500">
                      {formatRepoLabel(openSourceUrl)}
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 group-hover:border-sky-300 group-hover:text-sky-700">
                  <span>源码</span>
                  <ArrowUpRight className="h-3 w-3" />
                </span>
              </a>
            ) : null}

            {/* Return Transfer to Main Portal */}
            <a
              href={portalUrl}
              className="group flex w-full items-center justify-between gap-3 rounded-xl border border-sky-300/90 bg-gradient-to-r from-sky-50/90 to-cyan-50/80 p-3.5 transition-all hover:border-sky-500 hover:shadow-xs"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="font-mono-tech inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500 text-xs font-extrabold text-white shadow-2xs">
                  VS
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">
                    VS 主站线 → viikly.com
                  </p>
                  <p className="font-mono-tech truncate text-xs text-sky-800/80">
                    返回晴空水镜门户 · 同步当前天光
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-white transition-colors group-hover:bg-sky-600">
                <span>返程</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </a>
          </div>
        </div>
      </div>

      {/* Copy Toast with Mobile RouteBar Clearance */}
      <AnimatePresence>
        {toastText ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            role="status"
            className="fixed top-20 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-sky-400/50 bg-slate-900/95 px-4 py-2 text-xs font-semibold whitespace-nowrap text-white shadow-xl backdrop-blur-md"
          >
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>{toastText}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
