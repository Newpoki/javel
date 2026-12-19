/** A house among hills, for those without an image: by day, or by night in the dark theme. */
export function HouseIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 500 200"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      data-testid="house-illustration"
      aria-hidden
    >
      <rect width="500" height="200" className="fill-sky-100 dark:fill-slate-800" />
      {/* The sun, or the moon */}
      <circle cx="405" cy="48" r="20" className="fill-amber-200 dark:fill-slate-300" />
      {/* Clouds */}
      <g className="fill-white dark:fill-slate-700">
        <rect x="62" y="48" width="86" height="18" rx="9" />
        <rect x="82" y="36" width="44" height="24" rx="12" />
        <rect x="318" y="76" width="64" height="14" rx="7" />
        <rect x="332" y="67" width="32" height="18" rx="9" />
      </g>
      {/* Hills */}
      <path
        d="M0 158 C80 112 160 118 250 146 S420 176 500 128 V200 H0 Z"
        className="fill-emerald-200 dark:fill-emerald-900"
      />
      {/* Trees */}
      <g className="fill-amber-800/70 dark:fill-amber-950">
        <rect x="139" y="140" width="6" height="32" />
        <rect x="361" y="146" width="6" height="28" />
      </g>
      <g className="fill-emerald-400 dark:fill-emerald-700">
        <circle cx="142" cy="126" r="23" />
        <circle cx="364" cy="134" r="18" />
      </g>
      {/* The house */}
      <rect x="284" y="58" width="16" height="34" className="fill-rose-300 dark:fill-rose-900" />
      <rect x="190" y="98" width="120" height="80" className="fill-orange-50 dark:fill-slate-500" />
      <path
        d="M178 102 L250 46 L322 102 Z"
        strokeWidth="8"
        strokeLinejoin="round"
        className="fill-rose-400 stroke-rose-400 dark:fill-rose-800 dark:stroke-rose-800"
      />
      <path
        d="M238 178 V144 a12 12 0 0 1 24 0 V178 Z"
        className="fill-amber-700 dark:fill-amber-950"
      />
      <g className="fill-sky-200 dark:fill-amber-200">
        <circle cx="250" cy="80" r="9" />
        <rect x="203" y="120" width="22" height="24" rx="3" />
        <rect x="275" y="120" width="22" height="24" rx="3" />
      </g>
      {/* The ground */}
      <path
        d="M0 182 C120 166 380 166 500 180 V200 H0 Z"
        className="fill-emerald-300 dark:fill-emerald-800"
      />
    </svg>
  );
}
