// Animated solar plant illustration (pure SVG + CSS keyframes, no JS). Sun rays turn slowly, panels catch a light sweep,
// energy flows from the panel rows to the inverter and on to the grid. Decorative: hidden from screen readers.
// All motion is transform/opacity/stroke-dashoffset and stops under prefers-reduced-motion (see globals.css).

const ROWS = [
  { y: 196, x: 70, n: 5, d: 0 },
  { y: 236, x: 40, n: 6, d: 400 },
  { y: 276, x: 10, n: 7, d: 800 },
];

export function PlantScene({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 360" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="ps-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffe3a3" />
          <stop offset="55%" stopColor="#f5a524" />
          <stop offset="100%" stopColor="#f5a524" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ps-panel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a8cf0" />
          <stop offset="100%" stopColor="#0d4fa3" />
        </linearGradient>
        <linearGradient id="ps-sweep" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="50%" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ps-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f2a52" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#071226" stopOpacity="0" />
        </linearGradient>
        <clipPath id="ps-rows">
          {ROWS.flatMap((r) => Array.from({ length: r.n }, (_, i) => (
            <path key={`${r.y}-${i}`} d={panelPath(r.x + i * 78, r.y)} />
          )))}
        </clipPath>
      </defs>

      {/* Sun with slowly turning rays */}
      <g transform="translate(470 78)">
        <circle r="78" fill="url(#ps-sun)" className="animate-glow" />
        <g className="animate-spin-slow" style={{ transformOrigin: '0 0' }}>
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x="-2" y="-62" width="4" height="14" rx="2" fill="#ffd27a" opacity="0.85" transform={`rotate(${i * 30})`} />
          ))}
        </g>
        <circle r="30" fill="#ffc24d" />
      </g>

      {/* Ground */}
      <path d="M0 214 Q300 176 600 214 L600 360 L0 360 Z" fill="url(#ps-ground)" />

      {/* Panel rows (perspective parallelograms) */}
      {ROWS.map((r) => (
        <g key={r.y}>
          {Array.from({ length: r.n }, (_, i) => {
            const x = r.x + i * 78;
            return (
              <g key={i}>
                <path d={panelPath(x, r.y)} fill="url(#ps-panel)" stroke="#5fb0ff" strokeOpacity="0.35" strokeWidth="1" />
                <path d={`M${x + 22} ${r.y} L${x + 14} ${r.y + 26} M${x + 44} ${r.y} L${x + 36} ${r.y + 26} M${x + 6} ${r.y + 13} L${x + 66} ${r.y + 13}`} stroke="#bfe0ff" strokeOpacity="0.35" strokeWidth="0.8" />
                <path d={`M${x + 30} ${r.y + 26} L${x + 30} ${r.y + 34}`} stroke="#5f7da8" strokeWidth="2" />
              </g>
            );
          })}
        </g>
      ))}

      {/* Light sweep over all panels (one animated rect, clipped to the panels) */}
      <g clipPath="url(#ps-rows)">
        <rect x="-160" y="180" width="140" height="140" fill="url(#ps-sweep)" className="ps-sweep" />
      </g>

      {/* Energy flow: rows → inverter → grid */}
      <g fill="none" stroke="#f5a524" strokeWidth="2" strokeLinecap="round">
        <path className="animate-flow" d="M400 212 C 440 212, 455 226, 470 238" />
        <path className="animate-flow" d="M470 252 C 455 252, 452 252, 440 252" style={{ animationDelay: '-0.6s' }} />
        <path className="animate-flow" d="M488 300 C 470 300, 450 296, 420 292" style={{ animationDelay: '-1.2s' }} />
        <path className="animate-flow" d="M512 238 C 532 222, 548 196, 556 172" />
      </g>

      {/* Inverter */}
      <g transform="translate(468 232)">
        <rect width="44" height="54" rx="6" fill="#0b1b36" stroke="#2f6fb8" />
        <rect x="8" y="9" width="28" height="12" rx="2" fill="#071226" />
        <circle cx="14" cy="34" r="3" fill="#34d399" className="animate-glow" />
        <rect x="22" y="31" width="14" height="6" rx="1.5" fill="#1e3a66" />
      </g>

      {/* Grid tower */}
      <g transform="translate(556 112)" stroke="#7aa7dd" strokeWidth="1.6" fill="none" strokeLinejoin="round">
        <path d="M-14 66 L0 0 L14 66 M-10 46 L10 46 M-7 30 L7 30 M-20 14 L20 14 M-10 46 L7 30 M10 46 L-7 30" />
      </g>
    </svg>
  );
}

function panelPath(x: number, y: number) {
  return `M${x + 8} ${y} L${x + 70} ${y} L${x + 62} ${y + 26} L${x} ${y + 26} Z`;
}
