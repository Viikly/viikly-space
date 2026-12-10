import { LINE } from '../../lib/lineConfig';

interface StationBadgeProps {
  number: string;
  size?: 'sm' | 'md' | 'lg';
  topCode?: string;
}

const SIZE_MAP = {
  sm: {
    box: 'h-7 w-7 rounded-md border-[2.5px]',
    top: 'text-[7px] leading-none',
    num: 'text-[10px] leading-none font-extrabold',
  },
  md: {
    box: 'h-10 w-10 rounded-lg border-[3.5px]',
    top: 'text-[8.5px] leading-none',
    num: 'text-[14px] leading-none font-extrabold',
  },
  lg: {
    box: 'h-14 w-14 rounded-xl border-4',
    top: 'text-[10px] leading-none tracking-wider',
    num: 'text-[19px] leading-none font-black',
  },
} as const;

export function StationBadge({
  number,
  size = 'md',
  topCode = LINE.code,
}: StationBadgeProps) {
  const styles = SIZE_MAP[size];
  return (
    <span
      className={`font-mono-tech inline-flex shrink-0 flex-col items-center justify-center bg-white text-slate-900 shadow-2xs select-none ${styles.box}`}
      style={{ borderColor: LINE.color }}
    >
      <span className={`font-bold text-sky-600 ${styles.top}`}>{topCode}</span>
      <span className={`mt-0.5 tracking-tight text-slate-900 ${styles.num}`}>{number}</span>
    </span>
  );
}
