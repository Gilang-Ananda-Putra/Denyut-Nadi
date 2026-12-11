import { useEffect, useId, useMemo, useRef, useState } from "react";

export interface Pt { x: number; y: number | null }

interface Props {
  points: Pt[];
  height?: number;
  color?: string;
  unit?: string;
  yMin?: number;
  yMax?: number;
  xFormat?: (x: number) => string;
  animate?: boolean;
  ariaLabel: string;
}

const PAD = { l: 44, r: 14, t: 14, b: 26 };

/** Grafik garis SVG: gelombang halus, area gradasi, titik terakhir berdenyut, tween 600 ms saat data baru, putus pada y=null. */
export default function LineChart({ points, height = 220, color = "var(--accent)", unit = "", yMin, yMax, xFormat, animate = true, ariaLabel }: Props) {
  const prev = useRef<Map<number, number>>(new Map());
  const [shown, setShown] = useState<Pt[]>(points);
  const [hover, setHover] = useState<number | null>(null);
  const raf = useRef(0);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [W, setW] = useState(800);
  const gid = "g" + useId().replace(/[^a-z0-9]/gi, "");
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    cancelAnimationFrame(raf.current);
    if (!animate || reduce || points.length === 0) {
      setShown(points);
    } else {
      const from = prev.current;
      let lastY: number | null = null;
      const start = points.map((p) => {
        const f = from.get(p.x);
        const s = f ?? lastY ?? p.y;
        if (p.y !== null) lastY = f ?? p.y;
        return s;
      });
      const t0 = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / 600);
        const e = 1 - Math.pow(1 - t, 3);
        setShown(points.map((p, i) => {
          const s = start[i];
          return { x: p.x, y: p.y === null ? null : s === null ? p.y : s + (p.y - s) * e };
        }));
        if (t < 1) raf.current = requestAnimationFrame(step);
      };
      raf.current = requestAnimationFrame(step);
    }
    const m = new Map<number, number>();
    for (const p of points) if (p.y !== null) m.set(p.x, p.y);
    prev.current = m;
    return () => cancelAnimationFrame(raf.current);
  }, [points, animate, reduce]);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const fit = () => setW(Math.max(260, Math.round(el.getBoundingClientRect().width)));
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [points.length > 0]);

  const geo = useMemo(() => {
    const ys = points.map((p) => p.y).filter((v): v is number => v !== null);
    if (!points.length || !ys.length) return null;
    let lo = yMin ?? Math.min(...ys), hi = yMax ?? Math.max(...ys);
    if (yMin === undefined) lo = Math.floor((lo - 4) / 5) * 5;
    if (yMax === undefined) hi = Math.ceil((hi + 4) / 5) * 5;
    if (hi - lo < 10) { hi = lo + 10; }
    const x0 = points[0].x, x1 = points[points.length - 1].x;
    const sx = (x: number) => PAD.l + (x1 === x0 ? 0 : ((x - x0) / (x1 - x0)) * (W - PAD.l - PAD.r));
    const sy = (y: number) => PAD.t + (1 - (y - lo) / (hi - lo)) * (height - PAD.t - PAD.b);
    return { lo, hi, x0, x1, sx, sy };
  }, [points, yMin, yMax, height, W]);

  if (!geo) return <div className="chart-empty" style={{ height }}>Belum ada data untuk digambar</div>;
  const { lo, hi, x0, x1, sx, sy } = geo;

  // path per segmen (putus pada null), kurva halus (Catmull-Rom -> Bezier)
  const segs: Pt[][] = [];
  let cur: Pt[] = [];
  for (const p of shown) {
    if (p.y === null) { if (cur.length) segs.push(cur); cur = []; } else cur.push(p);
  }
  if (cur.length) segs.push(cur);
  const smooth = (s: Pt[]) => {
    const c = s.map((p) => [sx(p.x), sy(p.y as number)] as const);
    if (c.length === 1) return `M${c[0][0]},${c[0][1]}`;
    let d = `M${c[0][0].toFixed(1)},${c[0][1].toFixed(1)}`;
    for (let i = 0; i < c.length - 1; i++) {
      const p0 = c[i - 1] ?? c[i], p1 = c[i], p2 = c[i + 1], p3 = c[i + 2] ?? p2;
      const lo2 = Math.min(p1[1], p2[1]), hi2 = Math.max(p1[1], p2[1]);
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = Math.min(hi2, Math.max(lo2, p1[1] + (p2[1] - p0[1]) / 6));
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = Math.min(hi2, Math.max(lo2, p2[1] - (p3[1] - p1[1]) / 6));
      d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d;
  };
  const baseY = height - PAD.b;
  const ticks = 4;
  const last = [...shown].reverse().find((p) => p.y !== null);
  const hp = hover === null ? null : points[hover];
  const xf = xFormat ?? ((x: number) => String(Math.round(x)));

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const vx = ((e.clientX - r.left) / r.width) * W;
    let best = 0, bd = Infinity;
    points.forEach((p, i) => { const d = Math.abs(sx(p.x) - vx); if (d < bd && p.y !== null) { bd = d; best = i; } });
    setHover(best);
  };

  return (
    <svg ref={svgRef} className="chart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={ariaLabel}
      style={{ height }} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const v = lo + ((hi - lo) * i) / ticks, y = sy(v);
        return (
          <g key={i}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} className="grid" />
            <text x={PAD.l - 6} y={y + 4} textAnchor="end" className="axis">{Math.round(v)}</text>
          </g>
        );
      })}
      <text x={PAD.l} y={height - 6} className="axis">{xf(x0)}</text>
      <text x={W - PAD.r} y={height - 6} textAnchor="end" className="axis">{xf(x1)}</text>
      {segs.map((s, i) => (
        <g key={i}>
          {s.length > 1 && <path d={`${smooth(s)} L${sx(s[s.length - 1].x).toFixed(1)},${baseY} L${sx(s[0].x).toFixed(1)},${baseY} Z`} fill={`url(#${gid})`} />}
          <path d={smooth(s)} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" className="line" vectorEffect="non-scaling-stroke" />
        </g>
      ))}
      {last && last.y !== null && (
        <g>
          <circle cx={sx(last.x)} cy={sy(last.y)} r="5" fill={color} className="pulse-dot" />
          <circle cx={sx(last.x)} cy={sy(last.y)} r="3.2" fill="var(--bg-card)" stroke={color} strokeWidth="2" />
        </g>
      )}
      {hp && hp.y !== null && (
        <g pointerEvents="none">
          <line x1={sx(hp.x)} x2={sx(hp.x)} y1={PAD.t} y2={baseY} className="cursor" />
          <circle cx={sx(hp.x)} cy={sy(hp.y)} r="4" fill={color} />
          <g transform={`translate(${Math.min(Math.max(sx(hp.x) - 50, PAD.l), W - PAD.r - 100)},${PAD.t})`}>
            <rect width="100" height="36" rx="6" className="tip" />
            <text x="50" y="15" textAnchor="middle" className="tip-t">{hp.y.toFixed(1)} {unit}</text>
            <text x="50" y="29" textAnchor="middle" className="tip-s">{xf(hp.x)}</text>
          </g>
        </g>
      )}
    </svg>
  );
}
