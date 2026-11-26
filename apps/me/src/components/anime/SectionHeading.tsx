import type { ReactNode } from 'react';

interface SectionHeadingProps {
  index: string;
  enTitle: string;
  zhTitle: string;
  rightSlot?: ReactNode;
}

export function SectionHeading({ index, enTitle, zhTitle, rightSlot }: SectionHeadingProps) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-sky-100 pb-4">
      <div className="relative flex items-center gap-3.5">
        <span className="anime-skew inline-flex h-8 w-2 bg-gradient-to-b from-sky-500 to-cyan-400" />
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono-tech text-xs font-bold tracking-widest text-sky-600">
              {index}
            </span>
            <span className="text-slate-300">/</span>
            <span className="font-mono-tech text-xs font-semibold tracking-[0.22em] text-slate-400 uppercase">
              {enTitle}
            </span>
          </div>
          <h2 className="font-editorial mt-0.5 text-2xl font-bold tracking-[0.02em] text-slate-900 sm:text-[1.75rem]">
            {zhTitle}
          </h2>
        </div>
      </div>

      {rightSlot ? <div>{rightSlot}</div> : null}
    </div>
  );
}
