import type { ComponentType, ReactNode } from 'react';

export type KpiTone = 'blue' | 'emerald' | 'violet' | 'amber' | 'cyan' | 'rose' | 'indigo';

const TONE_STYLES: Record<KpiTone, { card: string; iconText: string; labelText: string; subText: string }> = {
  blue: {
    card: 'bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] shadow-md shadow-blue-600/20',
    iconText: 'text-blue-600',
    labelText: 'text-blue-100',
    subText: 'text-blue-100/90',
  },
  emerald: {
    card: 'bg-gradient-to-br from-[#10B981] to-[#059669] shadow-md shadow-emerald-600/20',
    iconText: 'text-emerald-600',
    labelText: 'text-emerald-50',
    subText: 'text-emerald-50/90',
  },
  violet: {
    card: 'bg-gradient-to-br from-[#7C3AED] to-[#6D28D9] shadow-md shadow-violet-600/20',
    iconText: 'text-violet-600',
    labelText: 'text-violet-100',
    subText: 'text-violet-100/90',
  },
  amber: {
    card: 'bg-gradient-to-br from-[#F59E0B] to-[#EA580C] shadow-md shadow-orange-500/20',
    iconText: 'text-orange-600',
    labelText: 'text-amber-50',
    subText: 'text-amber-50/90',
  },
  cyan: {
    card: 'bg-gradient-to-br from-[#06B6D4] to-[#0891B2] shadow-md shadow-cyan-600/20',
    iconText: 'text-cyan-600',
    labelText: 'text-cyan-50',
    subText: 'text-cyan-50/90',
  },
  rose: {
    card: 'bg-gradient-to-br from-[#F43F5E] to-[#E11D48] shadow-md shadow-rose-600/20',
    iconText: 'text-rose-600',
    labelText: 'text-rose-100',
    subText: 'text-rose-100/90',
  },
  indigo: {
    card: 'bg-gradient-to-br from-[#6366F1] to-[#4338CA] shadow-md shadow-indigo-600/20',
    iconText: 'text-indigo-600',
    labelText: 'text-indigo-100',
    subText: 'text-indigo-100/90',
  },
};

interface KpiCardProps {
  tone: KpiTone;
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: ReactNode;
  subtext?: string;
  action?: ReactNode;
}

export function KpiCard({ tone, icon: Icon, label, value, subtext, action }: KpiCardProps) {
  const s = TONE_STYLES[tone];
  return (
    <div
      className={`flex h-full flex-col justify-between gap-2 rounded-[12px] p-2.5 text-white sm:flex-row sm:items-center sm:gap-3 sm:rounded-[14px] sm:p-3.5 ${s.card}`}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white shadow-sm sm:h-8 sm:w-8 ${s.iconText}`}
          >
            <Icon className="h-3 w-3 sm:h-4 sm:w-4" />
          </span>
          <span
            className={`truncate text-[9px] font-semibold uppercase tracking-wide sm:text-[11px] sm:tracking-wider ${s.labelText}`}
          >
            {label}
          </span>
        </div>
        <div className="mt-1.5 sm:mt-2.5">
          <div className="truncate font-mono text-sm font-extrabold tabular-nums tracking-tight sm:text-xl">
            {value}
          </div>
          {subtext && (
            <p className={`mt-0.5 truncate text-[9px] tabular-nums sm:text-[11px] ${s.subText}`}>
              {subtext}
            </p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0 self-start sm:self-center">{action}</div>}
    </div>
  );
}
