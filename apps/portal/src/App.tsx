import { motion } from 'framer-motion';
import { Compass, Sparkles, Waves } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PortalPublicPayload } from '@viikly/shared';
import { ComplianceFooter } from './components/ComplianceFooter';
import { PortalCard } from './components/PortalCard';
import { SkyWaterCanvas } from './components/SkyWaterCanvas';
import { DEFAULT_PORTAL_PAYLOAD } from './defaults';

function formatClock(): string {
  return new Date().toLocaleTimeString('zh-CN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  });
}

const REVEAL_SPRING = {
  type: 'spring' as const,
  stiffness: 220,
  damping: 26,
};

export default function App() {
  const [data, setData] = useState<PortalPublicPayload>(DEFAULT_PORTAL_PAYLOAD);
  const [clock, setClock] = useState<string>(formatClock);

  useEffect(() => {
    let active = true;
    fetch('/api/public/portal')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: PortalPublicPayload | null) => {
        if (active && payload) {
          setData(payload);
        }
      })
      .catch(() => undefined);

    const timer = window.setInterval(() => setClock(formatClock()), 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (data.compliance.siteName) {
      document.title = data.compliance.siteName;
    }
  }, [data.compliance.siteName]);

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden">
      <SkyWaterCanvas />

      {/* Minimal 1px Translucent Observatory Frame & Vertical Side Rails */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-3 z-10 hidden rounded-2xl border border-white/35 sm:inset-5 sm:block"
      >
        <span className="font-mono-tech absolute -top-2 left-3 bg-transparent px-1 text-[10px] text-white/80">
          +
        </span>
        <span className="font-mono-tech absolute -top-2 right-3 bg-transparent px-1 text-[10px] text-white/80">
          +
        </span>
        <span className="font-mono-tech absolute -bottom-2 left-3 bg-transparent px-1 text-[10px] text-sky-900/35">
          +
        </span>
        <span className="font-mono-tech absolute right-3 -bottom-2 bg-transparent px-1 text-[10px] text-sky-900/35">
          +
        </span>

        <div className="font-mono-tech writing-vertical absolute top-1/2 left-3 -translate-y-1/2 text-[10px] tracking-[0.28em] text-sky-950/45 uppercase lg:left-4">
          CLEAR HORIZON // VIIKLY
        </div>
        <div className="font-mono-tech writing-vertical absolute top-1/2 right-3 -translate-y-1/2 text-[10px] tracking-[0.28em] text-sky-950/45 uppercase lg:right-4">
          OPTICAL PRISM · UTC+8 {clock}
        </div>
      </div>

      {/* Top Subtle Sky Telemetry Strip */}
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-6 pt-7 text-xs text-sky-950/80 sm:px-10 sm:pt-9">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={REVEAL_SPRING}
          className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/55 px-3.5 py-1.5 shadow-xs backdrop-blur-md"
        >
          <Compass className="h-3.5 w-3.5 text-sky-600" />
          <span className="tracking-wider">{data.portal.coordLabel || 'VIIKLY.COM'}</span>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...REVEAL_SPRING, delay: 0.06 }}
          className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/55 px-3.5 py-1.5 shadow-xs backdrop-blur-md"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-500" />
          </span>
          <span>CLEAR SKY · {clock}</span>
        </motion.div>
      </header>

      {/* Center Airy Title with Optical Compass Ring & 3D Frosted Prism Cards */}
      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-10 sm:px-10">
        <div className="relative mx-auto max-w-2xl text-center">
          {/* Slowly Rotating SVG Glass Optical Compass Ring */}
          <svg
            aria-hidden="true"
            viewBox="0 0 360 360"
            className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-64 w-64 -translate-x-1/2 -translate-y-1/2 opacity-65 sm:h-80 sm:w-80"
            fill="none"
          >
            <g className="origin-center animate-compass-slow">
              <circle
                cx="180"
                cy="180"
                r="164"
                stroke="rgba(255,255,255,0.68)"
                strokeWidth="1"
                strokeDasharray="6 8"
              />
              <circle cx="180" cy="16" r="2.5" fill="rgba(255,255,255,0.9)" />
              <circle cx="180" cy="344" r="2.5" fill="rgba(186,230,253,0.9)" />
            </g>
            <g className="origin-center animate-compass-reverse">
              <circle
                cx="180"
                cy="180"
                r="132"
                stroke="rgba(255,255,255,0.48)"
                strokeWidth="1"
              />
              <path
                d="M180 38 V52 M180 308 V322 M38 180 H52 M308 180 H322"
                stroke="rgba(255,255,255,0.75)"
                strokeWidth="1.2"
              />
            </g>
          </svg>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...REVEAL_SPRING, delay: 0.05 }}
            className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/65 px-4 py-1 text-[11px] font-medium tracking-[0.22em] text-sky-800 shadow-xs backdrop-blur-md"
          >
            <Sparkles className="h-3 w-3 text-sky-600" />
            <span>{data.portal.eyebrow}</span>
          </motion.div>

          {/* Split-Mask Reveal Headline */}
          <div className="mt-5 overflow-hidden py-1">
            <motion.h1
              initial={{ y: '105%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              transition={{ ...REVEAL_SPRING, delay: 0.12 }}
              className="text-3xl font-semibold tracking-tight text-slate-900 drop-shadow-[0_4px_18px_rgba(255,255,255,0.95)] sm:text-5xl"
            >
              {data.portal.headline}
            </motion.h1>
          </div>

          <div className="mt-3 overflow-hidden">
            <motion.p
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              transition={{ ...REVEAL_SPRING, delay: 0.2 }}
              className="text-base leading-relaxed text-slate-700 sm:text-lg"
            >
              {data.portal.subheadline}
            </motion.p>
          </div>

          {data.portal.ambientNote ? (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.34 }}
              className="mt-2.5 text-xs tracking-wide text-slate-600/95 sm:text-sm"
            >
              {data.portal.ambientNote}
            </motion.p>
          ) : null}
        </div>

        <section
          aria-label="子域名数字航线入口"
          className={`mt-11 grid gap-5 ${
            data.projects.length <= 2
              ? 'mx-auto w-full max-w-3xl grid-cols-1 md:grid-cols-2'
              : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {data.projects.map((project, index) => (
            <PortalCard key={project.id} project={project} index={index} />
          ))}
        </section>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.65 }}
          className="mt-7 flex justify-center"
        >
          <span className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-white/75 bg-white/50 px-3.5 py-1 text-[10px] tracking-widest text-sky-900/75 backdrop-blur-sm">
            <Waves className="h-3 w-3 text-sky-600" />
            <span>CLICK ANYWHERE · 轻触晴空水面激起涟漪</span>
          </span>
        </motion.div>
      </main>

      <ComplianceFooter compliance={data.compliance} />
    </div>
  );
}
