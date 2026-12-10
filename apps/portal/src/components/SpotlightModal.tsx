import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Compass,
  Copy,
  Globe,
  Search,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { SpotlightPublicPayload } from '@viikly/shared';
import type { SkyTheme } from './SkyWaterCanvas';

interface SpotlightModalProps {
  open: boolean;
  onClose: () => void;
  spotlightData: SpotlightPublicPayload;
  onSelectSkyTheme: (theme: SkyTheme) => void;
}

interface CommandEntry {
  id: string;
  group: '子域名入口' | '学习手记' | '联络方式' | '晴空光影';
  title: string;
  subtitle: string;
  keywords: string;
  actionKind: 'link' | 'copy' | 'theme';
  run: () => void;
}

export function SpotlightModal({
  open,
  onClose,
  spotlightData,
  onSelectSkyTheme,
}: SpotlightModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const flashBanner = (text: string) => {
    setCopiedBanner(text);
    if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => {
      setCopiedBanner(null);
      bannerTimerRef.current = null;
    }, 2200);
  };

  useEffect(
    () => () => {
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    },
    []
  );

  const meOrigin =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
      ? `http://${window.location.hostname}:5174`
      : 'https://me.viikly.com';

  const entries = useMemo<CommandEntry[]>(() => {
    const items: CommandEntry[] = [];

    for (const p of spotlightData.projects) {
      const launchable = p.status === 'LIVE';
      items.push({
        id: `proj-${p.id}`,
        group: '子域名入口',
        title: p.title,
        subtitle: launchable ? `${p.subdomainLabel} · ${p.summary}` : `${p.subdomainLabel}（开发中 · 暂未开放）· ${p.summary}`,
        keywords: `${p.title} ${p.subdomainLabel} ${p.category} ${p.techTags.join(' ')}`,
        actionKind: 'link',
        run: () => {
          if (!launchable) {
            flashBanner(`${p.title} 正在开发中，暂未开放外部访问`);
            return;
          }
          window.open(p.subdomainUrl, '_blank', 'noopener,noreferrer');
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
        actionKind: 'link',
        run: () => {
          window.open(`${meOrigin}/#note-${encodeURIComponent(n.slug)}`, '_blank', 'noopener,noreferrer');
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
            if (!navigator.clipboard) {
              flashBanner(`请复制: ${s.urlOrValue}`);
              return;
            }
            navigator.clipboard
              .writeText(s.urlOrValue)
              .then(() => flashBanner(`已复制 ${s.platform}: ${s.urlOrValue}`))
              .catch(() => flashBanner(`请复制: ${s.urlOrValue}`));
          } else {
            window.open(s.urlOrValue, '_blank', 'noopener,noreferrer');
            onClose();
          }
        },
      });
    }

    items.push(
      {
        id: 'theme-clear',
        group: '晴空光影',
        title: 'CLEAR SKY // 切换晴空水镜',
        subtitle: '纯正白昼晴空积雨云质感',
        keywords: 'clear sky sunny 晴空 白昼 主题',
        actionKind: 'theme',
        run: () => {
          onSelectSkyTheme('clear');
          onClose();
        },
      },
      {
        id: 'theme-morning',
        group: '晴空光影',
        title: 'MORNING // 切换晨曦微光',
        subtitle: '通透薄雾青与清甜晨风色调',
        keywords: 'morning dawn 晨曦 晨光 主题',
        actionKind: 'theme',
        run: () => {
          onSelectSkyTheme('morning');
          onClose();
        },
      },
      {
        id: 'theme-sunset',
        group: '晴空光影',
        title: 'SUNSET // 切换金色暮霞',
        subtitle: '新海诚风黄昏橘粉天际与湖面金辉',
        keywords: 'sunset dusk 暮霞 黄昏 日落 主题',
        actionKind: 'theme',
        run: () => {
          onSelectSkyTheme('sunset');
          onClose();
        },
      }
    );

    return items;
  }, [spotlightData, meOrigin, onClose, onSelectSkyTheme]);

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
    if (!open) return;
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery('');
    setSelectedIndex(0);
    setCopiedBanner(null);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 30);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      const target = returnFocusRef.current;
      returnFocusRef.current = null;
      if (target && document.contains(target)) target.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${selectedIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open, selectedIndex, filtered]);

  // Escape closes from anywhere; Tab stays inside the dialog (focus trap).
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'input, button, a[href], [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => !el.hasAttribute('disabled'));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = document.activeElement;
      if (!dialogRef.current.contains(current)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && current === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && current === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Arrow / Enter only act while the search field has focus, so Enter on the close button closes.
  const handleInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown') {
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

  const optionId = (entry: CommandEntry) => `spotlight-option-${entry.id}`;
  const activeEntry = filtered[selectedIndex];

  const renderIcon = (entry: CommandEntry) => {
    if (entry.group === '学习手记') return <BookOpen className="h-4 w-4 text-sky-600" />;
    if (entry.group === '联络方式') return <Globe className="h-4 w-4 text-emerald-600" />;
    if (entry.id === 'theme-morning') return <Sunrise className="h-4 w-4 text-cyan-600" />;
    if (entry.id === 'theme-sunset') return <Sunset className="h-4 w-4 text-amber-500" />;
    if (entry.id === 'theme-clear') return <Sun className="h-4 w-4 text-sky-500" />;
    return <Compass className="h-4 w-4 text-sky-600" />;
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
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            ref={dialogRef}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Spotlight 极速指令启动器"
            className="w-full max-w-2xl overflow-hidden rounded-3xl border border-white/95 bg-white/90 shadow-[0_32px_72px_-20px_rgba(14,116,184,0.38)] backdrop-blur-2xl"
          >
            <div className="flex items-center gap-3 border-b border-sky-100 px-5 py-4 focus-within:border-sky-300">
              <Search className="h-4.5 w-4.5 shrink-0 text-sky-600" />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-label="检索航线、手记、联络或天光"
                aria-expanded={filtered.length > 0}
                aria-controls="spotlight-listbox"
                aria-autocomplete="list"
                aria-activedescendant={activeEntry ? optionId(activeEntry) : undefined}
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="检索航线、手记、联络或天光..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 outline-none focus-visible:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭搜索"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-slate-600 transition-colors hover:border-sky-300 hover:text-sky-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {copiedBanner ? (
              <div role="status" className="flex items-center gap-2 border-b border-emerald-100 bg-emerald-50/90 px-5 py-2 text-xs font-medium text-emerald-700">
                <Check className="h-3.5 w-3.5" />
                <span>{copiedBanner}</span>
              </div>
            ) : null}

            <div className="daylight-scroll max-h-[54vh] overflow-y-auto p-2.5 pr-2">
              {filtered.length === 0 ? (
                <div role="status" className="flex flex-col items-center justify-center py-12 text-xs text-slate-500">
                  <Sparkles className="mb-2 h-5 w-5 text-sky-300" />
                  <span>未找到匹配的导航航线或手记</span>
                </div>
              ) : (
                <ul
                  ref={listRef}
                  id="spotlight-listbox"
                  role="listbox"
                  aria-label="检索结果"
                  className="space-y-1"
                >
                  {filtered.map((entry, idx) => {
                    const active = idx === selectedIndex;
                    return (
                      <li
                        key={entry.id}
                        id={optionId(entry)}
                        role="option"
                        aria-selected={active}
                        data-index={idx}
                        onMouseMove={() => {
                          if (!active) setSelectedIndex(idx);
                        }}
                        onClick={entry.run}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-colors ${
                          active
                            ? 'bg-sky-50/95 ring-1 ring-sky-200/80'
                            : 'hover:bg-sky-50/55'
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

                        <span aria-hidden="true" className="shrink-0 text-slate-400">
                          {entry.actionKind === 'copy' ? (
                            <Copy className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="font-mono-tech flex items-center justify-between gap-2 border-t border-sky-100 bg-sky-50/65 px-5 py-2.5 text-[10px] font-medium text-slate-600">
              <span className="hidden sm:inline">↑↓ 选择 · ENTER 执行 · ESC 关闭</span>
              <span className="sm:hidden">点选执行 · ESC</span>
              <span className="shrink-0 text-sky-700/80">VIIKLY SPOTLIGHT</span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
