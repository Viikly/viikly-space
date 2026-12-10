import { motion } from 'framer-motion';
import { Compass, Github, Search, Sparkles, Waves } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  PortalPublicPayload,
  ProbeResponsePayload,
  SpotlightPublicPayload,
  SubdomainProbeItem,
} from '@viikly/shared';
import { DualClockCapsule, SkyThemeSwitcher } from './components/AtmosphereControls';
import { ComplianceFooter } from './components/ComplianceFooter';
import { NotFoundPage } from './components/NotFoundPage';
import { PortalCard } from './components/PortalCard';
import { SkyWaterCanvas, type SkyTheme } from './components/SkyWaterCanvas';
import { SoundscapeCapsule } from './components/SoundscapeCapsule';
import { SpotlightModal } from './components/SpotlightModal';
import { DEFAULT_PORTAL_PAYLOAD } from './defaults';
import { apiUrl } from './lib/api';

const REVEAL_SPRING = {
  type: 'spring' as const,
  stiffness: 220,
  damping: 26,
};

const SIDE_RAIL_LABEL: Record<SkyTheme, string> = {
  morning: 'MORNING HORIZON · UTC+8',
  clear: 'SUMMER SKY · UTC+8',
  sunset: 'GOLDEN SUNSET · UTC+8',
};

const THEME_EYEBROW_LABEL: Record<SkyTheme, string> = {
  morning: 'VIIKLY // MORNING HORIZON',
  clear: 'VIIKLY // CLEAR SKY GATEWAY',
  sunset: 'VIIKLY // GOLDEN SUNSET',
};

const SITE_REGISTERED_NAME = 'Viikly的学习笔记';

function composeDocumentTitle(siteName: string): string {
  const name = siteName.trim();
  if (!name || name.includes(SITE_REGISTERED_NAME)) return name || SITE_REGISTERED_NAME;
  return `${name} · ${SITE_REGISTERED_NAME}`;
}

function detectShortcutLabel(): string {
  if (typeof navigator === 'undefined') return 'Ctrl K';
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent;
  return /mac|iphone|ipad|ipod/i.test(platform) ? '⌘K' : 'Ctrl K';
}

function detectCoarsePointer(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
}

function readInitialTheme(): SkyTheme {
  if (typeof window === 'undefined') return 'clear';
  try {
    const skyParam = new URLSearchParams(window.location.search).get('sky')?.toLowerCase().trim();
    if (skyParam === 'morning' || skyParam === 'clear' || skyParam === 'sunset') {
      return skyParam;
    }
    const saved = window.sessionStorage.getItem('viikly_sky_theme');
    if (saved === 'morning' || saved === 'clear' || saved === 'sunset') return saved;
  } catch {
    // ignore storage errors
  }
  return 'clear';
}

export default function App() {
  const pathname =
    typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') || '/' : '/';
  if (pathname !== '/') {
    return <NotFoundPage />;
  }
  return <PortalHome />;
}

function PortalHome() {
  const [data, setData] = useState<PortalPublicPayload>(DEFAULT_PORTAL_PAYLOAD);
  const [probesBySlug, setProbesBySlug] = useState<Record<string, SubdomainProbeItem>>({});
  const [skyTheme, setSkyTheme] = useState<SkyTheme>(readInitialTheme);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [shortcutLabel] = useState(detectShortcutLabel);
  const [isCoarsePointer, setIsCoarsePointer] = useState(detectCoarsePointer);
  const [spotlightData, setSpotlightData] = useState<SpotlightPublicPayload>({
    projects: DEFAULT_PORTAL_PAYLOAD.projects,
    notes: [],
    socials: [],
  });

  const handleThemeChange = (theme: SkyTheme) => {
    setSkyTheme(theme);
    try {
      window.sessionStorage.setItem('viikly_sky_theme', theme);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    const mq = window.matchMedia('(hover: none) and (pointer: coarse)');
    const onChange = () => setIsCoarsePointer(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/public/portal'))
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: PortalPublicPayload | null) => {
        if (active && payload) {
          setData(payload);
        }
      })
      .catch(() => undefined);

    fetch(apiUrl('/api/public/spotlight'))
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: SpotlightPublicPayload | null) => {
        if (active && payload) {
          setSpotlightData(payload);
        }
      })
      .catch(() => undefined);

    const loadProbes = () => {
      fetch(apiUrl('/api/public/probe'))
        .then((res) => (res.ok ? res.json() : null))
        .then((payload: ProbeResponsePayload | null) => {
          if (!active || !payload?.items) return;
          const mapped: Record<string, SubdomainProbeItem> = {};
          for (const item of payload.items) {
            mapped[item.slug] = item;
          }
          setProbesBySlug(mapped);
        })
        .catch(() => undefined);
    };

    // Poll only while the tab is visible; refresh immediately when the visitor comes back.
    let probeTimer: number | null = null;
    const startProbePolling = () => {
      if (probeTimer !== null) return;
      loadProbes();
      probeTimer = window.setInterval(loadProbes, 60_000);
    };
    const stopProbePolling = () => {
      if (probeTimer === null) return;
      window.clearInterval(probeTimer);
      probeTimer = null;
    };
    const onVisibilityChange = () => {
      if (document.hidden) stopProbePolling();
      else startProbePolling();
    };

    if (!document.hidden) startProbePolling();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      active = false;
      stopProbePolling();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    document.title = composeDocumentTitle(data.compliance.siteName);
  }, [data.compliance.siteName]);

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden">
      <SkyWaterCanvas skyTheme={skyTheme} />

      {/* Opening Clear-Sky Curtain Sweep */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0.95 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed inset-0 z-40 bg-gradient-to-br from-white via-sky-50 to-sky-100"
      />

      {/* Minimalist Translucent Observatory Frame & Vertical Side Rails (xl+ only so split-screen never overlaps) */}
      <div
        aria-hidden="true"
        data-side-rails="true"
        className="pointer-events-none fixed inset-5 z-10 hidden rounded-2xl border border-white/40 xl:block"
      >
        <div className="font-mono-tech writing-vertical absolute top-1/2 left-4 -translate-y-1/2 text-[10px] tracking-[0.28em] text-sky-950/50 uppercase">
          CLEAR HORIZON // VIIKLY
        </div>
        <div className="font-mono-tech writing-vertical absolute top-1/2 right-4 -translate-y-1/2 text-[10px] tracking-[0.28em] text-sky-950/50 uppercase">
          {SIDE_RAIL_LABEL[skyTheme]}
        </div>
      </div>

      {/* Top Subtle Telemetry & Atmosphere Controls Header (compact 2-row on mobile; locked single row on md+) */}
      <header className="relative z-30 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-5 pt-6 text-xs text-sky-950/80 sm:px-8 sm:pt-8 md:flex-nowrap xl:px-14">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={REVEAL_SPRING}
          className="font-mono-tech order-1 inline-flex h-[34px] shrink-0 items-center gap-2 rounded-full border border-white/85 bg-white/78 px-3.5 text-xs whitespace-nowrap shadow-xs backdrop-blur-md"
        >
          <Compass className="h-3.5 w-3.5 shrink-0 text-sky-600" />
          <span className="hidden tracking-wider lg:inline">
            {data.portal.coordLabel || 'DOMAIN INDEX · VIIKLY.COM'}
          </span>
          <span className="tracking-wider lg:hidden">VIIKLY.COM</span>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...REVEAL_SPRING, delay: 0.06 }}
          className="order-3 flex w-full items-center justify-between gap-1.5 md:order-2 md:ml-auto md:w-auto md:justify-end lg:gap-2"
        >
          <button
            type="button"
            onClick={() => setSpotlightOpen(true)}
            aria-haspopup="dialog"
            aria-keyshortcuts="Control+K Meta+K"
            title={`打开快捷指令搜索（${shortcutLabel}）`}
            className="font-mono-tech inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-full border border-white/85 bg-white/78 px-3 text-[11px] font-medium whitespace-nowrap text-sky-950/80 shadow-xs backdrop-blur-md transition-colors hover:border-sky-200 hover:bg-white/92 hover:text-sky-800"
          >
            <Search className="h-3.5 w-3.5 text-sky-600" />
            <span className="sr-only xl:not-sr-only">搜索</span>
            <kbd
              aria-hidden="true"
              className="hidden rounded border border-sky-200/80 bg-white/90 px-1.5 py-0.2 text-[9px] text-sky-700 lg:inline-block"
            >
              {shortcutLabel}
            </kbd>
          </button>
          {data.compliance.showOpenSourceLinks && data.compliance.openSourceUrl ? (
            <a
              href={data.compliance.openSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="查看 GitHub 开源仓库"
              title="Open Source · GitHub"
              className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/78 text-sky-950/80 shadow-xs backdrop-blur-md transition-colors hover:border-sky-200 hover:bg-white/92 hover:text-sky-800"
            >
              <Github className="h-3.5 w-3.5" />
            </a>
          ) : null}
          <SoundscapeCapsule skyTheme={skyTheme} />
          <SkyThemeSwitcher value={skyTheme} onChange={handleThemeChange} />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...REVEAL_SPRING, delay: 0.1 }}
          className="order-2 md:order-3"
        >
          <DualClockCapsule skyTheme={skyTheme} />
        </motion.div>
      </header>

      {/* Responsive Asymmetric Layout (centered max-w-2xl on <lg; balanced 7/5 on lg+) */}
      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 items-center px-5 py-8 sm:px-8 lg:max-w-6xl lg:py-10 xl:px-14">
        <div className="grid w-full grid-cols-1 items-center gap-9 lg:grid-cols-12 lg:gap-10">
          {/* Left: Vertical Accent Motif + Poetic Headline */}
          <div className="lg:col-span-6 xl:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...REVEAL_SPRING, delay: 0.06 }}
              className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/78 px-4 py-1 text-[11px] font-medium tracking-[0.22em] text-sky-800 shadow-xs backdrop-blur-md"
            >
              <Sparkles className="h-3 w-3 text-sky-600" />
              <span>
                {!data.portal.eyebrow || data.portal.eyebrow === 'VIIKLY // CLEAR SKY GATEWAY'
                  ? THEME_EYEBROW_LABEL[skyTheme]
                  : data.portal.eyebrow}
              </span>
            </motion.div>

            <div className="mt-5 flex items-start gap-4">
              <div
                aria-hidden="true"
                className="mt-2 hidden h-20 w-1 shrink-0 rounded-full bg-gradient-to-b from-sky-500 via-sky-300 to-transparent sm:block"
              />
              <div>
                <div className="overflow-hidden py-1">
                  <motion.h1
                    initial={{ y: '105%', opacity: 0 }}
                    animate={{ y: '0%', opacity: 1 }}
                    transition={{ ...REVEAL_SPRING, delay: 0.14 }}
                    className="font-editorial text-4xl font-bold tracking-[0.02em] text-slate-900 drop-shadow-[0_2px_18px_rgba(255,255,255,0.95)] sm:text-5xl xl:text-[3.4rem] xl:leading-[1.16]"
                  >
                    {data.portal.headline}
                  </motion.h1>
                </div>

                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...REVEAL_SPRING, delay: 0.22 }}
                  className="mt-3.5 max-w-xl text-base leading-relaxed text-slate-700 drop-shadow-[0_1px_10px_rgba(255,255,255,0.85)] sm:text-lg"
                >
                  {data.portal.subheadline}
                </motion.p>

                {data.portal.ambientNote ? (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6, delay: 0.34 }}
                    className="mt-3 max-w-lg rounded-r-xl border-l-2 border-sky-400/80 bg-white/45 px-3 py-1.5 text-xs leading-relaxed tracking-wide text-slate-700 backdrop-blur-xs sm:text-sm"
                  >
                    {data.portal.ambientNote}
                  </motion.p>
                ) : null}
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.55 }}
              className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/85 bg-white/78 px-3.5 py-1.5 text-[11px] tracking-wider text-sky-950/85 shadow-xs backdrop-blur-md"
            >
              <Waves className="h-3.5 w-3.5 text-sky-600" />
              <span>
                {isCoarsePointer
                  ? '轻点晴空洒落微光星芒 · 轻触湖面漾起层层涟漪'
                  : '轻拂晴空点亮微光星芒 · 掠过湖面漾起浪花航迹'}
              </span>
            </motion.div>
          </div>

          {/* Right: Frosted Glass Bookmark Portal Strips */}
          <section
            aria-label="子域名数字航线入口"
            className="flex flex-col gap-4 lg:col-span-6 xl:col-span-5"
          >
            <div className="flex items-center justify-between px-1">
              <span className="font-mono-tech text-[11px] font-semibold tracking-[0.22em] text-sky-900/75">
                SUBDOMAIN GATEWAYS
              </span>
              <span className="font-mono-tech text-[11px] text-sky-900/60">
                {String(data.projects.length).padStart(2, '0')} ROUTES
              </span>
            </div>

            {data.projects.map((project, index) => (
              <PortalCard
                key={project.id}
                project={project}
                index={index}
                probe={probesBySlug[project.slug]}
                skyTheme={skyTheme}
              />
            ))}
          </section>
        </div>
      </main>

      <ComplianceFooter compliance={data.compliance} />

      <SpotlightModal
        open={spotlightOpen}
        onClose={() => setSpotlightOpen(false)}
        spotlightData={
          spotlightData.projects.length > 0
            ? spotlightData
            : { projects: data.projects, notes: spotlightData.notes, socials: spotlightData.socials }
        }
        onSelectSkyTheme={handleThemeChange}
      />
    </div>
  );
}
