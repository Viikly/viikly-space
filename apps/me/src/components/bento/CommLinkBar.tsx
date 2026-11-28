import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  Github,
  Globe,
  Mail,
  MessageSquare,
  Tv,
} from 'lucide-react';
import { useState } from 'react';
import type { SocialLinkItem } from '@viikly/shared';
import { SectionHeading } from '../anime/SectionHeading';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface CommLinkBarProps {
  socials: SocialLinkItem[];
  openSourceUrl?: string;
}

function formatRepoLabel(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const trimmedPath = parsed.pathname.replace(/^\/+|\/+$/g, '');
    return trimmedPath || parsed.host;
  } catch {
    return 'Open Source Repo';
  }
}

function renderSocialIcon(iconKey: string) {
  switch (iconKey.toLowerCase()) {
    case 'github':
      return <Github className="h-4 w-4" />;
    case 'mail':
    case 'email':
      return <Mail className="h-4 w-4" />;
    case 'tv':
    case 'bilibili':
      return <Tv className="h-4 w-4" />;
    case 'code':
      return <Code2 className="h-4 w-4" />;
    case 'message':
      return <MessageSquare className="h-4 w-4" />;
    default:
      return <Globe className="h-4 w-4" />;
  }
}

export function CommLinkBar({ socials, openSourceUrl }: CommLinkBarProps) {
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);

  const handleCopy = async (item: SocialLinkItem) => {
    try {
      await navigator.clipboard.writeText(item.urlOrValue);
      setCopiedId(item.id);
      setToastText(`已复制 ${item.platform}: ${item.urlOrValue}`);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 2000);
      window.setTimeout(() => {
        setToastText(null);
      }, 2600);
    } catch {
      setToastText(`请手动复制: ${item.urlOrValue}`);
      window.setTimeout(() => setToastText(null), 2600);
    }
  };

  const trimmedRepoUrl = (openSourceUrl || '').trim();
  const totalCards = socials.length + (trimmedRepoUrl ? 1 : 0);
  const gridColsClass =
    totalCards >= 5
      ? 'grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5'
      : 'grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <>
      <section id="comm" className="scroll-mt-24">
        <SectionHeading index="05" enTitle="CONTACT" zhTitle="联络方式" />

        <div className={`grid ${gridColsClass}`}>
          {socials.map((item) => {
            const inner = (
              <>
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-100 transition-transform duration-200 group-hover/social:scale-105 group-hover/social:bg-sky-500 group-hover/social:text-white">
                    {renderSocialIcon(item.iconKey)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold tracking-wider text-slate-400">
                      {item.platform}
                    </p>
                    <p className="truncate text-sm font-semibold text-slate-900">{item.handle}</p>
                  </div>
                </div>

                <span className="shrink-0 text-slate-400 transition-transform duration-200 group-hover/social:translate-x-0.5 group-hover/social:-translate-y-0.5 group-hover/social:text-sky-600">
                  {item.actionType === 'COPY' ? (
                    copiedId === item.id ? (
                      <Check className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )
                  ) : (
                    <ArrowUpRight className="h-4 w-4" />
                  )}
                </span>

                <span
                  aria-hidden="true"
                  className="absolute right-0 bottom-0 left-0 h-0.5 origin-left scale-x-0 bg-gradient-to-r from-sky-400 to-cyan-400 transition-transform duration-300 group-hover/social:scale-x-100"
                />
              </>
            );

            return item.actionType === 'COPY' ? (
              <motion.button
                key={item.id}
                type="button"
                whileHover={{ y: -3, transition: SPRING_SNAPPY }}
                whileTap={{ scale: 0.985 }}
                onClick={() => handleCopy(item)}
                className="group/social relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-sky-100/90 bg-white/95 p-4 text-left shadow-[0_10px_28px_-20px_rgba(14,165,233,0.25)] transition-colors hover:border-sky-300"
              >
                {inner}
              </motion.button>
            ) : (
              <motion.a
                key={item.id}
                whileHover={{ y: -3, transition: SPRING_SNAPPY }}
                href={item.urlOrValue}
                target="_blank"
                rel="noopener noreferrer"
                className="group/social relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-sky-100/90 bg-white/95 p-4 shadow-[0_10px_28px_-20px_rgba(14,165,233,0.25)] transition-colors hover:border-sky-300"
              >
                {inner}
              </motion.a>
            );
          })}

          {trimmedRepoUrl ? (
            <motion.a
              whileHover={{ y: -3, transition: SPRING_SNAPPY }}
              href={trimmedRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group/social relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-sky-200/90 bg-gradient-to-br from-sky-50/60 via-white to-white p-4 shadow-[0_10px_28px_-20px_rgba(14,165,233,0.28)] transition-colors hover:border-sky-300"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100/80 text-sky-700 ring-1 ring-sky-200 transition-transform duration-200 group-hover/social:scale-105 group-hover/social:bg-sky-500 group-hover/social:text-white">
                  <Code2 className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono-tech text-[10px] font-semibold tracking-wider text-sky-600">
                    SOURCE CODE · MIT
                  </p>
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {formatRepoLabel(trimmedRepoUrl)}
                  </p>
                </div>
              </div>

              <span className="shrink-0 text-slate-400 transition-transform duration-200 group-hover/social:translate-x-0.5 group-hover/social:-translate-y-0.5 group-hover/social:text-sky-600">
                <ArrowUpRight className="h-4 w-4" />
              </span>

              <span
                aria-hidden="true"
                className="absolute right-0 bottom-0 left-0 h-0.5 origin-left scale-x-0 bg-gradient-to-r from-sky-400 to-cyan-400 transition-transform duration-300 group-hover/social:scale-x-100"
              />
            </motion.a>
          ) : null}
        </div>
      </section>

      <AnimatePresence>
        {toastText ? (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={SPRING_SNAPPY}
            className="fixed right-5 bottom-20 z-50 overflow-hidden rounded-2xl border border-sky-200 bg-white px-4 py-3 text-xs font-medium text-slate-800 shadow-lg"
          >
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-500" />
              <span>{toastText}</span>
            </div>
            <motion.div
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 2.5, ease: 'linear' }}
              className="mt-2 h-0.5 w-full origin-left rounded-full bg-sky-500"
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
