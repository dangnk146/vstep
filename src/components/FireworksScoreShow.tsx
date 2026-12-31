'use client';

import React, { useCallback, useEffect, useImperativeHandle, useRef, forwardRef } from 'react';

export interface SkillScores {
  listening: number;
  reading: number;
  writing: number;
  speaking: number;
  average: number;
  vstepRounded: number;
}

/**
 * Generates 4 VSTEP skill scores (0.5 increments, range 5.0–7.5)
 * whose exact arithmetic average is ALWAYS strictly > 5.715 and <= 6.5.
 *
 * Since each score is a multiple of 0.5, sum = L + R + W + S is a multiple of 0.5.
 * Valid sums: 23.0 (avg 5.75) through 26.0 (avg 6.50).
 */
export function generateB2Scores(): SkillScores {
  const validSums = [23.0, 23.5, 24.0, 24.5, 25.0, 25.5, 26.0];
  const targetUnits = Math.round(
    validSums[Math.floor(Math.random() * validSums.length)] * 2
  ); // half-point units: 46..52

  const minUnit = 10; // 5.0
  const maxUnit = 15; // 7.5

  for (let attempt = 0; attempt < 200; attempt += 1) {
    const a = minUnit + Math.floor(Math.random() * (maxUnit - minUnit + 1));
    const b = minUnit + Math.floor(Math.random() * (maxUnit - minUnit + 1));
    const c = minUnit + Math.floor(Math.random() * (maxUnit - minUnit + 1));
    const d = targetUnits - (a + b + c);
    if (d >= minUnit && d <= maxUnit) {
      const listening = a / 2;
      const reading = b / 2;
      const writing = c / 2;
      const speaking = d / 2;
      const average = (listening + reading + writing + speaking) / 4;
      if (average > 5.715 && average <= 6.5) {
        const vstepRounded = Math.round(average * 2) / 2;
        return { listening, reading, writing, speaking, average, vstepRounded };
      }
    }
  }

  // Deterministic safe fallback (avg = 6.125)
  return {
    listening: 6.0,
    reading: 6.5,
    writing: 5.5,
    speaking: 6.5,
    average: 6.125,
    vstepRounded: 6.0,
  };
}

export function formatScore(val: number): string {
  return Number.isInteger(val) ? val.toFixed(1) : String(val);
}

export function formatAverage(val: number): string {
  const fixed = val.toFixed(3).replace(/0+$/, '');
  return fixed.endsWith('.') ? `${fixed}0` : fixed;
}

export interface FireworksCanvasHandle {
  launchSalvo: (count?: number) => void;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: Array<{ x: number; y: number }>;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  gravity: number;
  drag: number;
}

const FIREWORK_PALETTES = [
  ['#fef08a', '#fde047', '#f59e0b', '#fffbeb'],
  ['#fde68a', '#fbbf24', '#fb7185', '#fef3c7'],
  ['#fff7ed', '#fed7aa', '#fbbf24', '#f97316'],
  ['#fef9c3', '#a7f3d0', '#fde047', '#ffffff'],
];

/**
 * HTML5 Canvas fireworks layer sized to its positioned parent card.
 * Launches upward rockets that burst into sparkling particles.
 */
export const FireworksCanvas = forwardRef<
  FireworksCanvasHandle,
  { onBurst?: (burstIndex: number) => void }
>(function FireworksCanvas({ onBurst }, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rocketsRef = useRef<Rocket[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const burstCounterRef = useRef(0);
  const onBurstRef = useRef(onBurst);
  const sizeRef = useRef({ width: 0, height: 0 });

  useEffect(() => {
    onBurstRef.current = onBurst;
  }, [onBurst]);

  const spawnRocket = useCallback((customXRatio?: number, customYRatio?: number) => {
    const { width, height } = sizeRef.current;
    if (width < 40 || height < 40) return;

    const palette = FIREWORK_PALETTES[Math.floor(Math.random() * FIREWORK_PALETTES.length)];
    const xRatio = customXRatio ?? 0.14 + Math.random() * 0.72;
    const targetYRatio = customYRatio ?? 0.14 + Math.random() * 0.28;
    const x = width * xRatio;
    const y = height + 8;
    const targetY = height * targetYRatio;
    const speed = 7.5 + Math.random() * 2.5;

    rocketsRef.current.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 1.4,
      vy: -speed,
      targetY,
      color: palette[Math.floor(Math.random() * palette.length)],
      trail: [],
    });
  }, []);

  const launchSalvo = useCallback(
    (count = 4) => {
      burstCounterRef.current = 0;
      const spread = [0.2, 0.4, 0.6, 0.8];
      for (let i = 0; i < count; i += 1) {
        const xRatio = spread[i % spread.length] + (Math.random() - 0.5) * 0.08;
        const yRatio = 0.16 + Math.random() * 0.2;
        window.setTimeout(() => spawnRocket(xRatio, yRatio), i * 190);
      }
    },
    [spawnRocket]
  );

  useImperativeHandle(ref, () => ({ launchSalvo }), [launchSalvo]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sizeRef.current = { width: rect.width, height: rect.height };
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const explode = (x: number, y: number) => {
      const palette = FIREWORK_PALETTES[Math.floor(Math.random() * FIREWORK_PALETTES.length)];
      const sparkCount = 46;
      for (let i = 0; i < sparkCount; i += 1) {
        const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.12;
        const speed = 1.6 + Math.random() * 3.8;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 46 + Math.random() * 30,
          color: palette[Math.floor(Math.random() * palette.length)],
          size: 1.8 + Math.random() * 2.2,
          gravity: 0.045,
          drag: 0.968,
        });
      }
      // Bright inner core ring
      for (let i = 0; i < 16; i += 1) {
        const angle = (Math.PI * 2 * i) / 16;
        const speed = 0.8 + Math.random() * 1.1;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 28 + Math.random() * 12,
          color: '#fffbeb',
          size: 2.2,
          gravity: 0.02,
          drag: 0.95,
        });
      }

      burstCounterRef.current += 1;
      onBurstRef.current?.(burstCounterRef.current);
    };

    let rafId = 0;
    const render = () => {
      const { width, height } = sizeRef.current;
      ctx.clearRect(0, 0, width, height);

      // Update & draw rockets
      for (let i = rocketsRef.current.length - 1; i >= 0; i -= 1) {
        const r = rocketsRef.current[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 9) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;
        r.vy *= 0.988;

        // Draw rocket glowing trail
        for (let t = 0; t < r.trail.length; t += 1) {
          const pt = r.trail[t];
          const alpha = (t + 1) / r.trail.length;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.4 + alpha * 1.6, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(254, 240, 138, ${(alpha * 0.72).toFixed(3)})`;
          ctx.fill();
        }

        // Rocket head
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = '#fffbeb';
        ctx.fill();

        if (r.y <= r.targetY || r.vy > -1.5) {
          explode(r.x, r.y);
          rocketsRef.current.splice(i, 1);
        }
      }

      // Update & draw sparks
      for (let i = sparksRef.current.length - 1; i >= 0; i -= 1) {
        const s = sparksRef.current[i];
        s.life += 1;
        if (s.life >= s.maxLife) {
          sparksRef.current.splice(i, 1);
          continue;
        }
        s.vx *= s.drag;
        s.vy *= s.drag;
        s.vy += s.gravity;
        s.x += s.vx;
        s.y += s.vy;

        const alpha = Math.max(0, 1 - s.life / s.maxLife);
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[5] h-full w-full"
    />
  );
});
