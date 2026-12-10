import { ArrowLeft, Layers } from 'lucide-react';
import type { ProjectItem } from '@viikly/shared';
import { ProjectsMatrix } from '../bento/ProjectsMatrix';

interface WorksDeckProps {
  projects: ProjectItem[];
  onBackToLobby: () => void;
}

export function WorksDeck({ projects, onBackToLobby }: WorksDeckProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="obs-glass flex flex-wrap items-center justify-between gap-3 rounded-3xl border px-5 py-4 sm:px-6">
        <div>
          <span className="font-mono-tech obs-accent-text inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em]">
            <Layers className="h-3.5 w-3.5" />
            <span>DECK 01 // WORKS HANGAR</span>
          </span>
          <h1 className="font-editorial mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
            造物工坊 · 全息企划矩阵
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

      <ProjectsMatrix projects={projects} />
    </div>
  );
}
