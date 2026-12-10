import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Compass,
  Copy,
  Globe,
  Hash,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SpotlightPublicPayload } from '@viikly/shared';
import { DECK_META, type ObservatoryDeck } from '../../lib/router';
import {
  buildPortalReturnUrl,
  SKY_MODES,
  type ObservatorySkyMode,
  type SkyPreference,
} from '../../lib/skyTheme';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface SpotlightModalProps {
  open: boolean;
  onClose: () => void;
  spotlightData: SpotlightPublicPayload;
  skyMode: ObservatorySkyMode;
  onOpenNote?: (slug: string) => void;
  onSelectDeck?: (deck: ObservatoryDeck) => void;
  onSelectSkyPreference?: (pref: SkyPreference) => void;
}

interface CommandEntry {
  id: string;
  group: '学习手记' | '作品企划' | '联络方式' | '观测站舱室' | '天象调光';
  title: string;
  subtitle: string;
  keywords: string;
  actionKind: 'link' | 'copy' | 'jump';
  run: () => void;
}

export function SpotlightModal({
  open,
  onClose,
  spotlightData,
  skyMode,
  onOpenNote,
  onSelectDeck,
  onSelectSkyPreference,
}: SpotlightModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const entries = useMemo<CommandEntry[]>(() => {
    const items: CommandEntry[] = [];

    for (const deckItem of DECK_META) {
      items.push({
        id: `deck-${deckItem.deck}`,
        group: '观测站舱室',
        title: `${deckItem.index} / ${deckItem.zhLabel} · ${deckItem.enLabel}`,
        subtitle: deckItem.tagline,
        keywords: `${deckItem.zhLabel} ${deckItem.enLabel} ${deckItem.path} 舱室 跳转`,
        actionKind: 'jump',
        run: () => {
          onSelectDeck?.(deckItem.deck);
          onClose();
        },
      });
    }

    for (const sky of SKY_MODES) {
      items.push({
        id: `sky-${sky.id}`,
        group: '天象调光',
        title: `切换天象：${sky.zhLabel} (${sky.enLabel})`,
        subtitle: sky.description,
        keywords: `天象 天空 主题 ${sky.zhLabel} ${sky.enLabel} ${sky.id}`,
        actionKind: 'jump',
        run: () => {
          onSelectSkyPreference?.(sky.id);
          onClose();
        },
      });
    }

    for (const n of spotlightData.notes) {
      items.push({
        id: `note-${n.id}`,
        group: '学习手记',
        title: n.title,
        subtitle: `${n.category} · ${n.readingMinutes} min`,
        keywords: `${n.title} ${n.category} ${n.tags.join(' ')} ${n.excerpt}`,
        actionKind: 'jump',
        run: () => {
          onOpenNote?.(n.slug);
          onClose();
        },
      });
    }

    for (const p of spotlightData.projects) {
      const launchable = p.status === 'LIVE';
      items.push({
        id: `proj-${p.id}`,
        group: '作品企划',
        title: p.title,
        subtitle: launchable
          ? `${p.subdomainLabel} · ${p.summary}`
          : `${p.subdomainLabel}（开发中 · 暂未开放）· ${p.summary}`,
        keywords: `${p.title} ${p.subdomainLabel} ${p.category} ${p.techTags.join(' ')}`,
        actionKind: 'link',
        run: () => {
          if (!launchable) {
            setCopiedBanner(`${p.title} 正在开发中，暂未开放外部访问`);
            window.setTimeout(() => setCopiedBanner(null), 2200);
            return;
          }
          window.open(p.subdomainUrl, '_blank', 'noopener,noreferrer');
          onClose();
        },
      });
    }

    for (const s of spotlightData.socials) {
      items.push({
        id: `social-${s.id}`,
        group: '联络方式',
        title: `${s.platform} · ${s.handle}`,
        subtitle: s.actionType === 'COPY' ? `一键复制 ${s.urlOrValue}` : s.urlOrValue,
        keywords: `${s.platform} ${s.handle} ${s.urlOrValue}`,
        actionKind: s.actionType === 'COPY' ? 'copy' : 'link',
        run: () => {
          if (s.actionType === 'COPY') {
            navigator.clipboard
              ?.writeText(s.urlOrValue)
              .then(() => setCopiedBanner(`已复制 ${s.platform}: ${s.urlOrValue}`))
              .catch(() => setCopiedBanner(`请复制: ${s.urlOrValue}`));
            window.setTimeout(() => setCopiedBanner(null), 2200);
          } else {
            window.open(s.urlOrValue, '_blank', 'noopener,noreferrer');
            onClose();
          }
        },
      });
    }

    items.push({
      id: 'portal-home',
      group: '观测站舱室',
      title: '前往主站 viikly.com // 晴空水镜传送门',
      subtitle: '携带当前天光返回 Viikly 主域名门户',
      keywords: 'viikly.com portal 主站 门户',
      actionKind: 'link',
      run: () => {
        window.location.href = buildPortalReturnUrl(skyMode);
      },
    });

    return items;
  }, [spotlightData, skyMode, onClose, onOpenNote, onSelectDeck, onSelectSkyPreference]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [entries, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setCopiedBanner(null);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, selectedIndex, onClose]);

  const renderIcon = (entry: CommandEntry) => {
    if (entry.group === '学习手记') return <BookOpen className="h-4 w-4 text-sky-600" />;
    if (entry.group === '作品企划') return <Compass className="h-4 w-4 text-sky-600" />;
    if (entry.group === '天象调光') return <Sun className="h-4 w-4 text-amber-500" />;
    if (entry.group === '联络方式') return <Globe className="h-4 w-4 text-emerald-600" />;
    return <Hash className="h-4 w-4 text-sky-500" />;
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-sky-950/20 px-4 pt-[12vh] backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Spotlight 极速指令启动器"
            className="obs-glass-strong w-full max-w-2xl overflow-hidden rounded-3xl border shadow-[0_32px_72px_-20px_rgba(14,116,184,0.34)]"
          >
            <div className="flex items-center gap-3 border-b border-sky-100/80 px-5 py-4 focus-within:border-sky-300">
              <Search className="h-4.5 w-4.5 shrink-0 text-sky-600" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="检索手记、作品、舱室或切换天象..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 outline-none focus-visible:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭搜索"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:border-sky-300 hover:text-sky-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {copiedBanner ? (
              <div className="flex items-center gap-2 border-b border-emerald-100 bg-emerald-50/90 px-5 py-2 text-xs font-medium text-emerald-700">
                <Check className="h-3.5 w-3.5" />
                <span>{copiedBanner}</span>
              </div>
            ) : null}

            <div className="daylight-scroll max-h-[54vh] overflow-y-auto p-2.5 pr-2">
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-xs text-slate-400">
                  <Sparkles className="mb-2 h-5 w-5 text-sky-300" />
                  <span>未找到匹配的手记、作品或快捷命令</span>
                </div>
              ) : (
                <ul className="space-y-1">
                  {filtered.map((entry, idx) => {
                    const active = idx === selectedIndex;
                    return (
                      <li key={entry.id}>
                        <button
                          type="button"
                          onMouseEnter={() => setSelectedIndex(idx)}
                          onClick={entry.run}
                          className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-colors ${
                            active
                              ? 'bg-white/95 ring-1 ring-sky-200/80'
                              : 'hover:bg-white/65'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-100 bg-white shadow-2xs">
                              {renderIcon(entry)}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-sm font-semibold text-slate-900">
                                  {entry.title}
                                </span>
                                <span className="shrink-0 rounded-full bg-sky-100/75 px-2 py-0.5 text-[10px] font-medium text-sky-800">
                                  {entry.group}
                                </span>
                              </div>
                              <p className="truncate text-xs text-slate-500">{entry.subtitle}</p>
                            </div>
                          </div>

                          <span className="shrink-0 text-slate-400">
                            {entry.actionKind === 'copy' ? (
                              <Copy className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpRight className="h-4 w-4" />
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="font-mono-tech flex items-center justify-between gap-2 border-t border-sky-100/80 bg-white/55 px-5 py-2.5 text-[10px] font-medium text-slate-600">
              <span className="hidden sm:inline">↑↓ 选择 · ENTER 执行 · ESC 关闭</span>
              <span className="sm:hidden">点选执行 · ESC</span>
              <span className="shrink-0 text-sky-700/80">OBSERVATORY SPOTLIGHT</span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
