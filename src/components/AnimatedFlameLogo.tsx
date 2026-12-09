"use client";

/**
 * Animated boiling-flame + magnifying-glass logo emblem for BuscaOfertas Tech.
 */
export function AnimatedFlameLogo() {
  return (
    <div
      className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#2d3277] shadow-sm ring-1 ring-black/15 sm:h-12 sm:w-12"
      aria-label="BuscaOfertas Tech"
    >
      <svg
        viewBox="0 0 64 64"
        className="h-8 w-8 sm:h-11 sm:w-11"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="flameOuterGrad" x1="32" y1="6" x2="32" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff9a1f" />
            <stop offset="55%" stopColor="#ff4d00" />
            <stop offset="100%" stopColor="#c81d11" />
          </linearGradient>
          <linearGradient id="flameMidGrad" x1="32" y1="14" x2="32" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffe600" />
            <stop offset="60%" stopColor="#ff7b00" />
            <stop offset="100%" stopColor="#e63900" />
          </linearGradient>
          <radialGradient id="lensGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff7ae" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#ff9a1f" stopOpacity="0.1" />
          </radialGradient>
          <linearGradient id="metalRing" x1="20" y1="22" x2="46" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="50%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#e2e8f0" />
          </linearGradient>
        </defs>

        {/* Rising sparks/embers */}
        <circle cx="17" cy="24" r="1.4" fill="#ffe600" className="animate-ember-1" />
        <circle cx="46" cy="22" r="1.3" fill="#ff9a1f" className="animate-ember-2" />
        <circle cx="31" cy="14" r="1.2" fill="#fff7ae" className="animate-ember-3" />

        {/* Outer boiling flame */}
        <path
          className="animate-flame-outer"
          d="M32 6C35 14 42 18 44 26C46 23 48 20 47 16C52 22 54 31 50 40C47 47 40 53 32 53C23 53 16 47 14 39C11 31 14 22 20 17C19 21 21 24 23 25C23 17 28 11 32 6Z"
          fill="url(#flameOuterGrad)"
        />

        {/* Mid boiling flame */}
        <path
          className="animate-flame-mid"
          d="M32 15C35 21 40 25 41 32C43 29 44 27 44 24C47 29 47 36 44 42C41 47 37 50 32 50C26 50 21 46 20 40C18 34 21 27 25 23C25 26 26 28 28 29C28 23 30 19 32 15Z"
          fill="url(#flameMidGrad)"
        />

        {/* Inner glowing core */}
        <ellipse
          cx="32"
          cy="39"
          rx="8"
          ry="10"
          fill="#fff3a1"
          className="animate-flame-core"
        />

        {/* Magnifying glass (gentle searching motion) */}
        <g className="animate-lens-search">
          {/* Magnifying glass handle */}
          <path
            d="M41.5 43.5L52.5 54.5"
            stroke="#1e293b"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M41.5 43.5L52.5 54.5"
            stroke="#94a3b8"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          {/* Magnifying glass lens */}
          <circle
            cx="32"
            cy="34"
            r="12"
            fill="url(#lensGlow)"
            stroke="url(#metalRing)"
            strokeWidth="3"
          />
          {/* Glass reflection */}
          <path
            d="M25 29C26.5 26.5 29 25 32 25"
            stroke="#ffffff"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.85"
          />
        </g>
      </svg>
    </div>
  );
}
