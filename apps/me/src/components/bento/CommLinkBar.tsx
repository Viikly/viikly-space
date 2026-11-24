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
import { FuiPanel } from '../fui/FuiPanel';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface CommLinkBarProps {
  socials: SocialLinkItem[];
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

export function CommLinkBar({ socials }: CommLinkBarProps) {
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

  return (
    <>
      <FuiPanel
        id="comm"
        code="04 // COMM_LINK"
        title="EXTERNAL CHANNELS & CONTACT"
        className="lg:col-span-12"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {socials.map((item) => {
            const inner = (
              <>
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-sky-100 bg-white text-sky-600 transition-transform duration-200 group-hover/social:scale-105 group-hover/social:border-sky-300">
                    {renderSocialIcon(item.iconKey)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {item.platform}
                    </p>
                    <p className="truncate text-sm font-medium text-slate-800">{item.handle}</p>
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

                {/* Bottom sweep bar */}
                <span
                  aria-hidden="true"
                  className="absolute right-0 bottom-0 left-0 h-[2px] origin-left scale-x-0 bg-sky-500 transition-transform duration-300 group-hover/social:scale-x-100"
                />
              </>
            );

            return item.actionType === 'COPY' ? (
              <motion.button
                key={item.id}
                type="button"
                whileHover={{ y: -2, transition: SPRING_SNAPPY }}
                whileTap={{ scale: 0.985 }}
                onClick={() => handleCopy(item)}
                className="group/social relative flex items-center justify-between gap-3 overflow-hidden border border-slate-200/85 bg-slate-50/60 p-3.5 text-left transition-colors hover:border-sky-300 hover:bg-white"
              >
                {inner}
              </motion.button>
            ) : (
              <motion.a
                key={item.id}
                whileHover={{ y: -2, transition: SPRING_SNAPPY }}
                href={item.urlOrValue}
                target="_blank"
                rel="noopener noreferrer"
                className="group/social relative flex items-center justify-between gap-3 overflow-hidden border border-slate-200/85 bg-slate-50/60 p-3.5 transition-colors hover:border-sky-300 hover:bg-white"
              >
                {inner}
              </motion.a>
            );
          })}
        </div>
      </FuiPanel>

      {/* Spring Copy Toast with Animated Countdown Progress Line */}
      <AnimatePresence>
        {toastText ? (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={SPRING_SNAPPY}
            className="font-mono-tech fixed right-5 bottom-5 z-50 overflow-hidden border border-sky-200 bg-white px-4 py-3 text-xs font-medium text-slate-800 shadow-lg"
          >
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-500" />
              <span>{toastText}</span>
            </div>
            <motion.div
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 2.5, ease: 'linear' }}
              className="mt-2 h-[2px] w-full origin-left bg-sky-500"
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
