"use client";

import { useState } from "react";

// A network's circle: its colour and name, or the official logo once the
// file is added at /networks/<slug>.png (MTN, Airtel, Glo, 9mobile).
export const NETWORKS = {
  MTN: { slug: "mtn", bg: "#ffcb05", ink: "#000000" },
  Airtel: { slug: "airtel", bg: "#e40000", ink: "#ffffff" },
  Glo: { slug: "glo", bg: "#3a9b3c", ink: "#ffffff" },
  "9mobile": { slug: "9mobile", bg: "#006b3e", ink: "#ffffff" },
};

export default function NetworkBadge({ network, size = 30, className = "" }) {
  const n = NETWORKS[network];
  const [logo, setLogo] = useState(true);
  if (!n) return <span className={`inline-block rounded-full bg-slate-200 ${className}`} style={{ width: size, height: size }} />;
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-extrabold ${className}`}
      style={{ width: size, height: size, background: n.bg, color: n.ink, fontSize: Math.max(8, Math.round(size * 0.27)) }}
      aria-hidden="true"
    >
      {network}
      {logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/networks/${n.slug}.png`} alt="" className="absolute inset-0 h-full w-full object-cover" onError={() => setLogo(false)} />
      )}
    </span>
  );
}
