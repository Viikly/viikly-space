import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Clock,
  CloudRain,
  Compass,
  Copy,
  Globe,
  Search,
  Sparkles,
  TrainFront,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SpotlightPublicPayload } from '@viikly/shared';
import { STATIONS } from '../../lib/lineConfig';
import type { ObservatoryDeck } from '../../lib/router';
import { buildPortalReturnUrl, WEATHER_OPTIONS, type Weather } from '../../lib/skyClock';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface SpotlightModalProps {
  open: boolean;
  onClose: () => void;
  spotlightData: SpotlightPublicPayload;
  hour: number;
  onOpenNote?: (slug: string) => void;
  onSelectDeck?: (deck: ObservatoryDeck) => void;
  onSelectWeather?: (weather: Weather) => void;
  onSelectHour?: (hour: number | null) => void;
}

interface CommandEntry {
  id: string;
  group: '车站' | '天气' | '时刻' | '学习手记' | '作品企划' | '联络方式';
  title: string;
  subtitle: string;
  keywords: string;
  actionKind: 'link' | 'copy' | 'jump';
  run: () => void;
}

const TIME_PRESETS: Array<{ label: string; hour: number | null; desc: string }> = [
  { label: '黎明 06:00', hour: 6, desc: '切换天空至破晓微光时段' },
  { label: '正午 12:00', hour: 12, desc: '切换天空至高透晴空积雨云时段' },
  { label: '逢魔时 18:00', hour: 18, desc: '切换天空至霞紫金橙黄昏时段' },
  { label: '星夜 23:00', hour: 23, desc: '切换天空至清透星月夜色时段' },
  { label: '回到实时时刻', hour: null, desc: '恢复跟随本地真实时间连续变化' },
];

export function SpotlightModal({
  open,
  onClose,
  spotlightData,
  hour,
  onOpenNote,
  onSelectDeck,
  onSelectWeather,
  onSelectHour,
}: SpotlightModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const entries = useMemo<CommandEntry[]>(() => {
    const items: CommandEntry[] = [];

    for (const st of STATIONS) {
      items.push({
        id: `station-${st.deck}`,
        group: '车站',
        title: `${st.code} ${st.zh}站 · ${st.romaji}`,
        subtitle: st.tagline,
        keywords: `${st.code} ${st.zh} ${st.kana} ${st.romaji} ${st.path} ${st.tagline} 车站 跳转${
          st.deck === 'guestbook' ? ' 留言板 留言簿 guestbook 駅ノート 伝言 message' : ''
        }`,
        actionKind: 'jump',
        run: () => {
          onSelectDeck?.(st.deck);
          onClose();
        },
      });
    }

    for (const w of WEATHER_OPTIONS) {
      items.push({
        id: `weather-${w.id}`,
        group: '天气',
        title: `切换沿线天气：${w.zhLabel} (${w.enLabel})`,
        subtitle: w.hint,
        keywords: `天气 weather ${w.zhLabel} ${w.enLabel} ${w.id}`,
        actionKind: 'jump',
        run: () => {
          onSelectWeather?.(w.id);
          onClose();
        },
      });
    }

    for (const preset of TIME_PRESETS) {
      items.push({
        id: `time-${preset.hour ?? 'live'}`,
        group: '时刻',
        title: `拨动时刻：${preset.label}`,
        subtitle: preset.desc,
        keywords: `时刻 天空 hour time ${preset.label}`,
        actionKind: 'jump',
        run: () => {
          onSelectHour?.(preset.hour);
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
      group: '车站',
      title: '换乘主站 viikly.com // 晴空水镜传送门',
      subtitle: '携带当前天光返回 Viikly 主域名门户',
      keywords: 'viikly.com portal 主站 门户 换乘',
      actionKind: 'link',
      run: () => {
        window.location.href = buildPortalReturnUrl(hour);
      },
    });

    return items;
  }, [spotlightData, hour, onClose, onOpenNote, onSelectDeck, onSelectWeather, onSelectHour]);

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
    if (entry.group === '车站') return <TrainFront className="h-4 w-4 text-sky-600" />;
    if (entry.group === '天气') return <CloudRain className="h-4 w-4 text-cyan-600" />;
    if (entry.group === '时刻') return <Clock className="h-4 w-4 text-amber-500" />;
    if (entry.group === '学习手记') return <BookOpen className="h-4 w-4 text-sky-600" />;
    if (entry.group === '作品企划') return <Compass className="h-4 w-4 text-sky-600" />;
    return <Globe className="h-4 w-4 text-emerald-600" />;
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/20 px-4 pt-[12vh] backdrop-blur-sm"
        >
          <div className="line-panel-wrap w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -8 }}
              transition={SPRING_SNAPPY}
              role="dialog"
              aria-modal="true"
              aria-label="晴空线快速检索与发车指令"
              className="line-panel overflow-hidden rounded-2xl"
            >
              <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
                <Search className="h-4.5 w-4.5 shrink-0 text-sky-600" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="检索车站、天气、时刻、手记或作品..."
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
                    <span>未找到匹配的车站、手记或指令</span>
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
                            className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                              active ? 'bg-sky-50 ring-1 ring-sky-200' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white">
                                {renderIcon(entry)}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="truncate text-sm font-semibold text-slate-900">
                                    {entry.title}
                                  </span>
                                  <span className="shrink-0 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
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

              <div className="font-mono-tech flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/80 px-5 py-2.5 text-[10px] font-medium text-slate-600">
                <span className="hidden sm:inline">↑↓ 选择 · ENTER 执行 · ESC 关闭</span>
                <span className="sm:hidden">点选执行 · ESC</span>
                <span className="shrink-0 text-sky-700">SEIKŪ LINE COMMAND</span>
              </div>
            </motion.div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
