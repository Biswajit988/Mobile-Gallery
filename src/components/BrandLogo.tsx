import { useId } from 'react';

interface BrandLogoProps {
  variant?: 'sidebar' | 'mobile';
  size?: number;
  shopName?: string;
  collapsed?: boolean;
}

export function BrandLogo({
  variant = 'sidebar',
  size = 40,
  shopName,
  collapsed = false,
}: BrandLogoProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bgGradId = `pmpBgGrad-${uid}`;
  const plusGradId = `pmpPlusGrad-${uid}`;

  const isSidebar = variant === 'sidebar';

  return (
    <div
      className={`flex select-none items-center min-w-0 ${
        collapsed ? 'justify-center' : 'gap-3'
      }`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-md"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgGradId} x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#06B6D4" />
            <stop offset="55%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
          <linearGradient
            id={plusGradId}
            x1="25"
            y1="24"
            x2="43"
            y2="42"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>

        <rect x="2" y="2" width="44" height="44" rx="13" fill={`url(#${bgGradId})`} />
        <rect
          x="2.75"
          y="2.75"
          width="42.5"
          height="42.5"
          rx="12.25"
          stroke="white"
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />

        <path
          d="M10 13C10 11.3431 11.3431 10 13 10H27C28.6569 10 30 11.3431 30 13V35.5L27.5 33.5L25 35.5L22.5 33.5L20 35.5L17.5 33.5L15 35.5L12.5 33.5L10 35.5V13Z"
          fill="#FFFFFF"
        />

        <rect x="14" y="15" width="12" height="2.8" rx="1.4" fill="#2563EB" />
        <rect x="14" y="20.5" width="9.5" height="2.2" rx="1.1" fill="#64748B" />
        <rect x="14" y="25.2" width="7" height="2.2" rx="1.1" fill="#94A3B8" />

        <circle cx="34" cy="33" r="9.5" fill={`url(#${plusGradId})`} stroke="#FFFFFF" strokeWidth="2" />
        <rect x="29.5" y="31.8" width="9" height="2.4" rx="1.2" fill="#FFFFFF" />
        <rect x="32.8" y="28.5" width="2.4" height="9" rx="1.2" fill="#FFFFFF" />
      </svg>

      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <span
              className={`truncate text-[17px] font-extrabold tracking-tight ${
                isSidebar ? 'text-white' : 'text-slate-900 dark:text-white'
              }`}
            >
              POS
            </span>
            <span className="shrink-0 rounded-md bg-gradient-to-r from-emerald-400 to-teal-500 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 shadow-sm">
              PLUS
            </span>
          </div>
          <p
            className={`truncate text-[11px] font-medium tracking-wide ${
              isSidebar ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {shopName && shopName !== 'POS Management Plus' ? shopName : 'Management Suite'}
          </p>
        </div>
      )}
    </div>
  );
}
