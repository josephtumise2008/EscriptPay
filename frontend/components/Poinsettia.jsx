import { useId } from "react";

// The Christmas flower (poinsettia): green leaves, red bracts, gold centre.
const LEAVES = [22, 82, 142, 202, 262, 322];
const OUTER = [0, 45, 90, 135, 180, 225, 270, 315];
const INNER = [22, 94, 166, 238, 310];
const DOTS = [0, 60, 120, 180, 240, 300].map((a) => [4.2 * Math.cos((a * Math.PI) / 180), 4.2 * Math.sin((a * Math.PI) / 180)]);

export default function Poinsettia({ size = 48, className = "", style }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true" className={className} style={style}>
      <defs>
        <linearGradient id={`pr${id}`} x1="0" y1="0" x2="0" y2="-40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9f1239" />
          <stop offset="1" stopColor="#e11d48" />
        </linearGradient>
        <linearGradient id={`pi${id}`} x1="0" y1="0" x2="0" y2="-26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#be123c" />
          <stop offset="1" stopColor="#fb7185" />
        </linearGradient>
      </defs>
      {LEAVES.map((a) => (
        <path key={`l${a}`} d="M0 0 C 7 -12, 8 -30, 0 -44 C -8 -30, -7 -12, 0 0Z" fill="#1f7a3a" transform={`rotate(${a})`} />
      ))}
      {OUTER.map((a) => (
        <g key={`o${a}`} transform={`rotate(${a})`}>
          <path d="M0 0 C 8 -11, 9 -27, 0 -40 C -9 -27, -8 -11, 0 0Z" fill={`url(#pr${id})`} />
          <path d="M0 -4 L0 -34" stroke="#8f0f22" strokeWidth="0.9" opacity="0.55" />
        </g>
      ))}
      {INNER.map((a) => (
        <path key={`i${a}`} d="M0 0 C 5 -8, 6 -18, 0 -26 C -6 -18, -5 -8, 0 0Z" fill={`url(#pi${id})`} transform={`rotate(${a})`} />
      ))}
      <circle r="5" fill="#166534" />
      {DOTS.map(([x, y], i) => (
        <circle key={`d${i}`} cx={x.toFixed(2)} cy={y.toFixed(2)} r="2.1" fill="#facc15" stroke="#a16207" strokeWidth="0.5" />
      ))}
      <circle r="1.8" fill="#fde047" />
    </svg>
  );
}
