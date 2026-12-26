'use client';

import React, { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

interface Particle {
  x: number;
  y: number;
  size: number;
  speedY: number;
  speedX: number;
  rotation: number;
  rotationSpeed: number;
  swayPhase: number;
  swayAmp: number;
  kind: 'blossom' | 'petal' | 'leaf';
  alpha: number;
}

/** Reusable 5-petal golden Vietnamese apricot blossom (Hoa Mai Vàng) */
function MaiFlower({
  cx,
  cy,
  scale = 1,
}: {
  cx: number;
  cy: number;
  scale?: number;
}) {
  return (
    <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse
          key={deg}
          cx="0"
          cy="-9.5"
          rx="6.2"
          ry="8.2"
          transform={`rotate(${deg})`}
          className="fill-yellow-400 dark:fill-yellow-300"
        />
      ))}
      <circle cx="0" cy="0" r="3.6" className="fill-red-600 dark:fill-orange-500" />
      <circle cx="-1" cy="-1" r="1.1" className="fill-yellow-100" />
    </g>
  );
}

/** Fresh spring green leaf / lucky sprout (Lộc Non) */
function SpringLeaf({
  cx,
  cy,
  rotate = 0,
  scale = 1,
}: {
  cx: number;
  cy: number;
  rotate?: number;
  scale?: number;
}) {
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rotate}) scale(${scale})`}>
      <path
        d="M-11 0 C-5 -6, 5 -6, 12 0 C5 6, -5 6, -11 0 Z"
        className="fill-emerald-500 dark:fill-emerald-400"
      />
      <path
        d="M-9 0 L9 0"
        stroke="#dcfce7"
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.7"
      />
    </g>
  );
}

/**
 * Global Tết Xuân Nảy Lộc atmosphere across ALL pages:
 * - Blooming golden apricot branches rich with fresh spring green leaves & sprouts.
 * - Gentle drifting apricot petals + lucky green spring leaves.
 * - Subtle green grass & lucky sprouts strip along the bottom edge (above nav bar) on subpages too.
 */
export function TetGlobalDecor() {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let isDark = document.documentElement.classList.contains('dark');
    let pointerX = -9999;

    const particles: Particle[] = [];

    const createParticle = (randomY: boolean): Particle => {
      const roll = Math.random();
      const kind: Particle['kind'] = roll < 0.28 ? 'blossom' : roll < 0.65 ? 'petal' : 'leaf';
      return {
        x: Math.random() * Math.max(width, 320),
        y: randomY ? Math.random() * Math.max(height, 500) : -24 - Math.random() * 60,
        size: (isHome ? 4.4 : 3.6) + Math.random() * (isHome ? 4.6 : 3.2),
        speedY: (isHome ? 0.34 : 0.26) + Math.random() * 0.42,
        speedX: -0.22 + Math.random() * 0.44,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.018,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 0.3 + Math.random() * 0.45,
        kind,
        alpha: (isHome ? 0.42 : 0.28) + Math.random() * (isHome ? 0.35 : 0.24),
      };
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = isHome
        ? width < 640
          ? 12
          : 18
        : width < 640
          ? 5
          : 8;

      while (particles.length < targetCount) particles.push(createParticle(true));
      while (particles.length > targetCount) particles.pop();
    };

    resize();

    const handlePointerMove = (e: PointerEvent) => {
      pointerX = e.clientX;
    };

    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains('dark');
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const drawFivePetalBlossom = (size: number, alpha: number) => {
      const petalFill = isDark
        ? `rgba(253, 224, 71, ${alpha.toFixed(3)})`
        : `rgba(250, 204, 21, ${alpha.toFixed(3)})`;
      const centerFill = isDark
        ? `rgba(249, 115, 22, ${Math.min(1, alpha + 0.15).toFixed(3)})`
        : `rgba(220, 38, 38, ${Math.min(1, alpha + 0.1).toFixed(3)})`;

      ctx.fillStyle = petalFill;
      for (let i = 0; i < 5; i += 1) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(0, -size * 0.62, size * 0.42, size * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = centerFill;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.24, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawSinglePetal = (size: number, alpha: number) => {
      ctx.fillStyle = isDark
        ? `rgba(253, 224, 71, ${alpha.toFixed(3)})`
        : `rgba(234, 179, 8, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.52, size * 0.88, 0.25, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawSpringLeaf = (size: number, alpha: number) => {
      ctx.fillStyle = isDark
        ? `rgba(74, 222, 128, ${(alpha * 0.85).toFixed(3)})`
        : `rgba(34, 197, 94, ${(alpha * 0.82).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.45, size * 0.95, 0.3, 0, Math.PI * 2);
      ctx.fill();
    };

    const render = (nowMs: number) => {
      const t = nowMs * 0.001;
      ctx.clearRect(0, 0, width, height);

      const breeze = pointerX > 0 ? (pointerX / Math.max(width, 1) - 0.5) * 0.35 : 0;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.y += p.speedY;
        p.x += p.speedX + Math.sin(t * 1.05 + p.swayPhase) * p.swayAmp + breeze;
        p.rotation += p.rotationSpeed;

        if (p.y > height + 30) {
          particles[i] = createParticle(false);
          continue;
        }
        if (p.x < -30) p.x = width + 25;
        if (p.x > width + 30) p.x = -25;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        if (p.kind === 'blossom') {
          drawFivePetalBlossom(p.size, p.alpha * (isDark ? 0.78 : 0.72));
        } else if (p.kind === 'leaf') {
          drawSpringLeaf(p.size, p.alpha * (isDark ? 0.72 : 0.65));
        } else {
          drawSinglePetal(p.size, p.alpha * (isDark ? 0.68 : 0.62));
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      themeObserver.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, [isHome]);

  const branchSizeClass = isHome
    ? 'h-28 w-40 sm:h-44 sm:w-64 opacity-95 dark:opacity-90'
    : 'h-16 w-24 sm:h-24 sm:w-36 opacity-75 dark:opacity-75';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[45] overflow-hidden select-none"
    >
      {/* Gently drifting golden apricot petals & lucky green spring leaves on every page */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Top-Left Apricot Branch with Lush Green Sprouts */}
      <svg
        viewBox="0 0 260 190"
        className={`absolute top-0 left-0 animate-mai-sway transition-all duration-300 ${branchSizeClass}`}
      >
        <path
          d="M-8 10 C42 28, 96 42, 168 62 C202 72, 224 88, 242 104"
          fill="none"
          stroke="#6b4423"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M66 34 C94 64, 110 92, 120 124"
          fill="none"
          stroke="#6b4423"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M126 50 C158 34, 188 26, 218 28"
          fill="none"
          stroke="#6b4423"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Fresh green spring leaves & lucky buds */}
        <SpringLeaf cx={44} cy={22} rotate={-25} scale={1.1} />
        <SpringLeaf cx={94} cy={66} rotate={38} scale={0.95} />
        <SpringLeaf cx={146} cy={70} rotate={28} scale={1.05} />
        <SpringLeaf cx={182} cy={32} rotate={-18} scale={0.95} />
        <SpringLeaf cx={242} cy={104} rotate={35} scale={0.85} />
        <MaiFlower cx={72} cy={36} scale={0.95} />
        <MaiFlower cx={122} cy={116} scale={0.78} />
        <MaiFlower cx={164} cy={56} scale={1.08} />
        <MaiFlower cx={212} cy={28} scale={0.72} />
        <MaiFlower cx={230} cy={92} scale={0.82} />
        {isHome && (
          <>
            <line x1="104" y1="45" x2="104" y2="74" stroke="#b45309" strokeWidth="1.4" />
            <rect x="94" y="74" width="20" height="24" rx="9" className="fill-red-600 dark:fill-red-500" />
            <rect x="98" y="72" width="12" height="3.5" rx="1.5" className="fill-yellow-300" />
            <rect x="98" y="96.5" width="12" height="3.5" rx="1.5" className="fill-yellow-300" />
            <line x1="104" y1="100" x2="104" y2="112" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>

      {/* Top-Right Apricot Branch with Lush Green Sprouts */}
      <svg
        viewBox="0 0 260 190"
        className={`absolute top-0 right-0 animate-mai-sway-right transition-all duration-300 ${branchSizeClass}`}
      >
        <g transform="translate(260 0) scale(-1 1)">
          <path
            d="M-8 14 C46 32, 102 48, 174 66 C206 74, 228 90, 246 106"
            fill="none"
            stroke="#6b4423"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M78 40 C104 70, 122 98, 134 128"
            fill="none"
            stroke="#6b4423"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M132 54 C162 36, 190 28, 220 30"
            fill="none"
            stroke="#6b4423"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <SpringLeaf cx={50} cy={26} rotate={-22} scale={1.08} />
          <SpringLeaf cx={104} cy={76} rotate={36} scale={0.92} />
          <SpringLeaf cx={154} cy={74} rotate={26} scale={1.05} />
          <SpringLeaf cx={190} cy={34} rotate={-16} scale={0.9} />
          <SpringLeaf cx={244} cy={106} rotate={32} scale={0.85} />
          <MaiFlower cx={82} cy={40} scale={0.92} />
          <MaiFlower cx={132} cy={122} scale={0.76} />
          <MaiFlower cx={170} cy={60} scale={1.04} />
          <MaiFlower cx={216} cy={30} scale={0.74} />
          <MaiFlower cx={232} cy={94} scale={0.8} />
        </g>
      </svg>

      {/* Subpages stay clean with only top apricot branches & gentle drifting petals */}
    </div>
  );
}
