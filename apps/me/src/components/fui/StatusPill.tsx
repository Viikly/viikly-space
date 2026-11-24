type StatusVariant = 'LIVE' | 'ONLINE' | 'DEV' | 'BUILDING' | 'ARCHIVED' | 'AWAY';

const VARIANT_STYLES: Record<
  StatusVariant,
  { bg: string; text: string; border: string; dot: string; label: string }
> = {
  LIVE: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    dot: 'bg-emerald-500',
    label: 'LIVE',
  },
  ONLINE: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    dot: 'bg-emerald-500',
    label: 'ONLINE',
  },
  DEV: {
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
    label: 'DEV',
  },
  BUILDING: {
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
    label: 'BUILDING',
  },
  ARCHIVED: {
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    border: 'border-slate-200',
    dot: 'bg-slate-400',
    label: 'ARCHIVED',
  },
  AWAY: {
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    border: 'border-slate-200',
    dot: 'bg-slate-400',
    label: 'AWAY',
  },
};

export function StatusPill({ status }: { status: StatusVariant }) {
  const style = VARIANT_STYLES[status];
  const isAnimated = status === 'LIVE' || status === 'ONLINE' || status === 'DEV' || status === 'BUILDING';

  return (
    <span
      className={`font-mono-tech inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold tracking-wider ${style.bg} ${style.text} ${style.border}`}
    >
      <span className="relative flex h-1.5 w-1.5">
        {isAnimated ? (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${style.dot}`}
          />
        ) : null}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${style.dot}`} />
      </span>
      {style.label}
    </span>
  );
}
