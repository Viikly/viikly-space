import { animate, useMotionValue } from 'framer-motion';
import { Activity, CalendarDays, Clock, MapPin, Radio } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ProfileConfig, SiteComplianceConfig } from '@viikly/shared';
import { FuiPanel } from '../fui/FuiPanel';
import { StatusPill } from '../fui/StatusPill';

interface StatusTelemetryCardProps {
  profile: ProfileConfig;
  compliance: SiteComplianceConfig;
  projectCount: number;
}

function calcDaysOnline(launchDate: string): number {
  const start = new Date(`${launchDate}T00:00:00`);
  if (Number.isNaN(start.getTime())) return 1;
  const diff = Math.floor((Date.now() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff + 1);
}

function AnimatedNumber({ value, pad = 0 }: { value: number; pad?: number }) {
  const mv = useMotionValue(0);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const controls = animate(mv, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [mv, value]);

  return <>{pad > 0 ? String(display).padStart(pad, '0') : display}</>;
}

function formatSecondsClock(): string {
  return new Date().toLocaleTimeString('zh-CN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function StatusTelemetryCard({
  profile,
  compliance,
  projectCount,
}: StatusTelemetryCardProps) {
  const daysOnline = calcDaysOnline(compliance.siteLaunchDate);
  const [clock, setClock] = useState(formatSecondsClock);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const clockTimer = window.setInterval(() => setClock(formatSecondsClock()), 1000);
    const waveTimer = window.setInterval(() => {
      if (!document.hidden) {
        setPhase((p) => (p + 0.35) % (Math.PI * 2));
      }
    }, 60);

    return () => {
      window.clearInterval(clockTimer);
      window.clearInterval(waveTimer);
    };
  }, []);

  // Build crisp animated oscilloscope waveform SVG path
  const wavePoints = Array.from({ length: 28 }, (_, i) => {
    const x = (i / 27) * 180;
    const amp = 4 + Math.sin(i * 0.45 + phase) * 3.5 + Math.cos(i * 0.9 - phase * 1.4) * 2;
    const y = 14 + Math.sin(i * 0.65 + phase * 1.6) * amp * 0.55;
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');

  return (
    <FuiPanel
      code="00B // TELEMETRY"
      title="LIVE STATUS"
      accentStripe="amber"
      className="lg:col-span-4"
      rightSlot={<StatusPill status={profile.statusState} />}
    >
      <div className="flex h-full flex-col justify-between gap-4">
        <div>
          <div className="flex items-start gap-2.5 border border-slate-200/85 bg-slate-50/85 p-3.5">
            <Radio className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
            <div>
              <p className="font-mono-tech text-[10px] font-semibold tracking-widest text-slate-400">
                CURRENT FOCUS
              </p>
              <p className="mt-1 text-sm font-medium leading-snug text-slate-800">
                {profile.statusText || 'System standby · Ready to ship'}
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="border border-slate-200/80 bg-white p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <CalendarDays className="h-3.5 w-3.5 text-sky-500" />
                <span className="font-mono-tech">UPTIME</span>
              </div>
              <p className="font-mono-tech mt-1 text-lg font-bold text-slate-900">
                <AnimatedNumber value={daysOnline} />
                <span className="ml-1 text-xs font-normal text-slate-500">DAYS</span>
              </p>
            </div>

            <div className="border border-slate-200/80 bg-white p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Activity className="h-3.5 w-3.5 text-amber-500" />
                <span className="font-mono-tech">NODES</span>
              </div>
              <p className="font-mono-tech mt-1 text-lg font-bold text-slate-900">
                <AnimatedNumber value={projectCount} pad={2} />
                <span className="ml-1 text-xs font-normal text-slate-500">SITES</span>
              </p>
            </div>
          </div>

          {/* Live Signal Oscilloscope Mini HUD */}
          <div className="mt-3 border border-slate-200/80 bg-slate-50/70 px-3 py-2">
            <div className="mb-1 flex items-center justify-between">
              <span className="font-mono-tech text-[9px] font-semibold tracking-widest text-slate-400">
                SIGNAL // OSC-01
              </span>
              <span className="font-mono-tech inline-flex items-center gap-1 text-[10px] font-medium text-sky-600">
                <Clock className="h-3 w-3" />
                {clock}
              </span>
            </div>
            <svg viewBox="0 0 180 28" className="h-7 w-full overflow-visible" fill="none">
              <line x1="0" y1="14" x2="180" y2="14" stroke="#E2E8F0" strokeWidth="1" />
              <path d={wavePoints} stroke="#0EA5E9" strokeWidth="1.6" strokeLinecap="round" />
              <circle
                cx={((phase / (Math.PI * 2)) * 180).toFixed(1)}
                cy="14"
                r="2.4"
                fill="#F59E0B"
              />
            </svg>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-sky-500" />
            {profile.location || 'Earth · UTC+8'}
          </span>
          <span className="font-mono-tech text-[10px] tracking-wider text-slate-400">
            SYS NOMINAL
          </span>
        </div>
      </div>
    </FuiPanel>
  );
}
