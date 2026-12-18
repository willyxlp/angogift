'use client';
import { ReactNode, useEffect, useId, useRef, useState } from 'react';
import { HEART_FILL, HEART_PATH, HEART_VIEWBOX } from './logo-data';

/**
 * EntreLaços identity: a heart tied from one ribbon, pink fading into black.
 * On first paint the outline draws itself, the ribbon fills in, and a light sweeps across.
 */
export function LogoMark({ size = 36, animate = true, mono = false, className = '' }: { size?: number; animate?: boolean; mono?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  if (mono) {
    return (
      <svg className={`el-mark mono ${className}`} width={size} height={size * 185 / 190} viewBox={HEART_VIEWBOX} aria-hidden="true">
        <path d={HEART_PATH} fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg className={`el-mark${animate ? ' draw' : ''} ${className}`} width={size} height={size * 185 / 190} viewBox={HEART_VIEWBOX} aria-hidden="true">
      <defs>
        <clipPath id={`c${id}`}><path d={HEART_PATH} /></clipPath>
        <linearGradient id={`s${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#c${id})`}>
        <image className="fill" href={HEART_FILL} width="190" height="185" preserveAspectRatio="none" />
        <rect className="shine" x="-90" y="-20" width="70" height="230" fill={`url(#s${id})`} />
      </g>
      <path className="outline" d={HEART_PATH} fill="none" pathLength={1} />
    </svg>
  );
}

export function Wordmark({ size = 34, animate = true, light = false, sub }: { size?: number; animate?: boolean; light?: boolean; sub?: ReactNode }) {
  return (
    <span className={`el-logo${light ? ' light' : ''}`} style={{ ['--logo-size' as string]: `${size}px` }}>
      <LogoMark size={size} animate={animate} />
      <span className="el-word">
        <span className="el-name">Entre<em>Laços</em></span>
        {sub && <span className="el-sub">{sub}</span>}
      </span>
    </span>
  );
}

/** A thin wavy ribbon used as a divider and as a decoration behind headings. */
export function RibbonLine({ className = '' }: { className?: string }) {
  return (
    <svg className={`ribbon-line ${className}`} viewBox="0 0 600 24" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 12 C 50 0, 100 24, 150 12 S 250 0, 300 12 S 400 24, 450 12 S 550 0, 600 12" fill="none" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Counts a number up from 0 the first time it is shown. Keeps any text around the number. */
export function CountUp({ value, ms = 900 }: { value: ReactNode; ms?: number }) {
  const text = typeof value === 'number' || typeof value === 'string' ? String(value) : null;
  const m = text?.match(/^(\D*?)([\d\s.,\u00a0\u202f]*\d)(.*)$/);
  const target = m ? Number(m[2].replace(/[^\d]/g, '')) : NaN;
  const [shown, setShown] = useState<string | null>(null);
  const done = useRef(false);
  useEffect(() => {
    if (!m || !Number.isFinite(target) || target === 0 || done.current) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    done.current = true;
    const sep = m[2].match(/[\s.,\u00a0\u202f]/)?.[0];
    const fmt = (n: number) => (sep ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep) : String(n));
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(`${m[1]}${fmt(Math.round(target * eased))}${m[3]}`);
      if (k < 1) raf = requestAnimationFrame(tick);
      else setShown(null);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!text) return <>{value}</>;
  return <>{shown ?? text}</>;
}

/** Little burst of ribbons and confetti, for happy moments (order placed, delivered). */
export function Confetti({ pieces = 36 }: { pieces?: number }) {
  const colors = ['var(--brand)', 'var(--gold)', 'var(--rose)', 'var(--wine)', 'var(--blush-2)'];
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: pieces }, (_, i) => (
        <i key={i} style={{
          ['--x' as string]: `${(i * 37) % 100}%`,
          ['--d' as string]: `${(i % 9) * 0.07}s`,
          ['--r' as string]: `${(i * 53) % 360}deg`,
          ['--dx' as string]: `${((i * 29) % 80) - 40}px`,
          background: colors[i % colors.length],
        }} />
      ))}
    </div>
  );
}

/** Content placeholder that shimmers while data loads. */
export function Skeleton({ rows = 3, cards = false }: { rows?: number; cards?: boolean }) {
  if (cards) {
    return (
      <div className="pgrid">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="sk-card"><div className="sk sk-img" /><div className="sk sk-line" /><div className="sk sk-line short" /></div>
        ))}
      </div>
    );
  }
  return (
    <div className="sk-rows" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="sk sk-row" style={{ animationDelay: `${i * 0.08}s` }} />)}
    </div>
  );
}
