import { ArrowLeft, Orbit } from 'lucide-react';
import type { SkillItem } from '@viikly/shared';
import { SkillsMatrix } from '../bento/SkillsMatrix';

interface RadarDeckProps {
  skills: SkillItem[];
  onBackToLobby: () => void;
}

export function RadarDeck({ skills, onBackToLobby }: RadarDeckProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="obs-glass flex flex-wrap items-center justify-between gap-3 rounded-3xl border px-5 py-4 sm:px-6">
        <div>
          <span className="font-mono-tech obs-accent-text inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em]">
            <Orbit className="h-3.5 w-3.5" />
            <span>DECK 03 // TELEMETRY & RADAR</span>
          </span>
          <h1 className="font-editorial mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
            能力星盘 · 技术参数总览
          </h1>
        </div>

        <button
          type="button"
          onClick={onBackToLobby}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white bg-white/85 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>返回大厅</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7">
        <SkillsMatrix skills={skills} />
      </div>
    </div>
  );
}
