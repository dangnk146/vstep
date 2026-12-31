'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Database, Heart, Lightbulb, Sparkles } from 'lucide-react';
import examIndex from '@/data/index.json';
import {
  FireworksCanvas,
  type FireworksCanvasHandle,
  formatAverage,
  formatScore,
  generateB2Scores,
  type SkillScores,
} from '@/components/FireworksScoreShow';

/** Traditional Vietnamese geometric corner ornament (Hồi văn Tết góc khung) */
function CornerOrnament({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none h-10 w-10 sm:h-16 sm:w-16 lg:h-24 lg:w-24 text-amber-200/80 select-none ${className ?? ''}`}
    >
      <path
        d="M4 92 V4 H92 M4 22 H22 V4 M22 22 H40 V12 H30 V30 H12 V48 H22"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="square"
      />
    </svg>
  );
}

/** Hydration-safe stylized 5-petal cream-gold blossom (uses pure rotate instead of Math.cos/sin) */
function StylizedBlossom({ x, y, r }: { x: number; y: number; r: number }) {
  const offset = Number((r * 0.65).toFixed(2));
  const petalR = Number((r * 0.52).toFixed(2));
  const centerR = Number((r * 0.35).toFixed(2));
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((deg) => (
        <circle
          key={deg}
          cx={0}
          cy={-offset}
          r={petalR}
          transform={`rotate(${deg})`}
          fill="#fef3c7"
        />
      ))}
      <circle cx={0} cy={0} r={centerR} fill="#b91c1c" />
    </g>
  );
}

/** Delicate golden firework burst, lucky cloud & stylized apricot twigs inside the crimson hero card */
function CardFestiveAccents() {
  return (
    <>
      {/* Lucky golden cloud at top-left */}
      <svg
        viewBox="0 0 110 42"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-[20%] h-7 sm:h-10 w-auto text-amber-200/70 select-none"
      >
        <path
          d="M12 28 C12 20, 22 18, 28 22 C32 10, 48 8, 56 18 C64 12, 78 14, 82 24 C90 22, 98 26, 98 32 C98 37, 92 38, 86 38 H22 C14 38, 12 34, 12 28 Z"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path d="M36 27 C40 22, 48 22, 50 27" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>

      {/* Delicate golden firework at top-right */}
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute top-14 right-8 sm:top-18 sm:right-20 h-9 w-9 sm:h-14 sm:w-14 text-amber-200/50 select-none"
      >
        {Array.from({ length: 12 }).map((_, i) => (
          <g key={i} transform={`rotate(${i * 30} 32 32)`}>
            <line x1="32" y1="24" x2="32" y2="10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="32" cy="7" r="1.5" fill="currentColor" />
          </g>
        ))}
        <circle cx="32" cy="32" r="4" stroke="currentColor" strokeWidth="1.2" />
      </svg>

      {/* Delicate golden stylized apricot twig on card right edge */}
      <svg
        viewBox="0 0 150 110"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 h-24 sm:h-36 lg:h-44 w-auto text-amber-100/80 select-none hidden sm:block"
      >
        <path
          d="M150 42 C116 44, 88 54, 42 58 M96 50 C80 68, 66 80, 48 92 M116 46 C100 32, 86 24, 70 20"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <StylizedBlossom x={42} y={58} r={6} />
        <StylizedBlossom x={74} y={46} r={4.5} />
        <StylizedBlossom x={52} y={88} r={5} />
        <StylizedBlossom x={70} y={20} r={4.5} />
        <StylizedBlossom x={108} y={38} r={5.5} />
      </svg>

      {/* Delicate golden stylized apricot twig on card bottom-left */}
      <svg
        viewBox="0 0 150 110"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute left-0 bottom-8 h-24 sm:h-36 lg:h-44 w-auto text-amber-100/80 select-none hidden sm:block"
      >
        <g transform="translate(150 0) scale(-1 1)">
          <path
            d="M150 46 C116 48, 86 58, 38 62 M94 54 C78 72, 64 84, 46 96 M114 50 C98 34, 84 26, 68 22"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <StylizedBlossom x={38} y={62} r={6} />
          <StylizedBlossom x={76} y={48} r={4.5} />
          <StylizedBlossom x={48} y={92} r={5} />
          <StylizedBlossom x={68} y={22} r={4.5} />
        </g>
      </svg>
    </>
  );
}

const SKILL_META: Array<{ key: 'listening' | 'reading' | 'writing' | 'speaking'; label: string }> = [
  { key: 'listening', label: 'Listening' },
  { key: 'reading', label: 'Reading' },
  { key: 'writing', label: 'Writing' },
  { key: 'speaking', label: 'Speaking' },
];

export default function Home() {
  const fireworksRef = useRef<FireworksCanvasHandle | null>(null);
  const [scores, setScores] = useState<SkillScores | null>(null);
  const [revealedCount, setRevealedCount] = useState<number>(4);
  const [salvoKey, setSalvoKey] = useState<number>(0);

  const schoolsList = useMemo(() => {
    const merged = new Set<string>(examIndex.schools);
    for (const item of examIndex.speaking) merged.add(item.school);
    for (const item of examIndex.writing) merged.add(item.school);
    return Array.from(merged);
  }, []);

  const totalSpeaking = useMemo(
    () => examIndex.speaking.reduce((sum, item) => sum + item.count, 0),
    []
  );
  const totalWriting = useMemo(
    () => examIndex.writing.reduce((sum, item) => sum + item.count, 0),
    []
  );

  const triggerFireworks = useCallback(() => {
    const next = generateB2Scores();
    setScores(next);
    setSalvoKey((k) => k + 1);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setRevealedCount(4);
      return;
    }
    setRevealedCount(0);
    fireworksRef.current?.launchSalvo(4);
  }, []);

  const handleBurst = useCallback((burstIndex: number) => {
    setRevealedCount((prev) => Math.max(prev, Math.min(4, burstIndex)));
  }, []);

  useEffect(() => {
    triggerFireworks();
    const interval = window.setInterval(() => {
      triggerFireworks();
    }, 7500);
    return () => window.clearInterval(interval);
  }, [triggerFireworks]);

  const showAverage = revealedCount >= 4 && scores !== null;

  return (
    <section
      aria-label="Trang chủ VSTEP Prep - Tết Nguyên Đán"
      className="fixed inset-x-0 top-0 bottom-12 z-40 flex flex-col items-center justify-center overflow-hidden overscroll-none p-2 sm:p-4 lg:p-6 pt-[calc(env(safe-area-inset-top)+0.5rem)] text-center animate-fade-in bg-[#f5f5f7] dark:bg-[#0f0f11]"
    >
      {/* Full-canvas Key Visual Crimson Red Tết Card framed by bright spring sky */}
      <div className="tet-hero-card relative z-10 flex h-full w-full flex-col items-center justify-center overflow-y-auto rounded-[22px] sm:rounded-[30px] px-4 py-4 sm:px-10 sm:py-7 text-amber-50">
        {/* Real-time upward fireworks bursting inside the hero card */}
        <FireworksCanvas ref={fireworksRef} onBurst={handleBurst} />

        {/* 4 Classic Tết Corner Ornaments */}
        <CornerOrnament className="absolute top-2.5 left-2.5 sm:top-5 sm:left-5" />
        <CornerOrnament className="absolute top-2.5 right-2.5 sm:top-5 sm:right-5 rotate-90" />
        <CornerOrnament className="absolute bottom-2.5 right-2.5 sm:bottom-5 sm:right-5 rotate-180" />
        <CornerOrnament className="absolute bottom-2.5 left-2.5 sm:bottom-5 sm:left-5 -rotate-90" />

        {/* Subtle golden clouds & stylized apricot twigs inside the card */}
        <CardFestiveAccents />

        {/* Handwritten Vietnamese Script Kicker */}
        <p className="font-tet-script relative z-10 text-2xl sm:text-4xl lg:text-[3.1rem] text-white drop-shadow-[0_3px_12px_rgba(0,0,0,0.28)] leading-none -mb-1 sm:-mb-1.5">
          Trợ lý chạm aim
        </p>

        {/* Tall Condensed Cream-Gold Display Title */}
        <h1 className="font-tet-display relative z-10 text-5xl sm:text-7xl lg:text-[5.5rem] font-bold uppercase tracking-[0.06em] leading-[1.0] text-vstep-gradient drop-shadow-[0_5px_18px_rgba(80,10,10,0.38)]">
          VSTEP B1–B2
        </h1>

        {/* Cream-Gold Tết Plaque: Interactive Fireworks 4-Skill B2 Score Reveal */}
        <div className="relative z-10 mt-3 sm:mt-5 flex w-full max-w-[580px] justify-center">
          <div
            role="button"
            tabIndex={0}
            onClick={triggerFireworks}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerFireworks();
              }
            }}
            aria-label="Bắn pháo hoa nhận 4 điểm kỹ năng VSTEP mục tiêu B2"
            className="tet-plaque w-full cursor-pointer rounded-2xl sm:rounded-3xl px-4 py-3 sm:px-6 sm:py-4 text-[#9e1c17] transition-transform duration-200 hover:scale-[1.015] active:scale-[0.99]"
          >
            <div className="flex items-center justify-between gap-2 text-[10px] sm:text-xs font-bold uppercase tracking-[0.12em] text-[#9e1c17]/85">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#b91c1c]" />
                <span>Pháo hoa 4 kỹ năng B2</span>
              </span>
              <span className="rounded-full bg-[#9e1c17]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#9e1c17] hover:bg-[#9e1c17]/20">
                Bắn lại ✨
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-4 gap-2 sm:gap-3" key={salvoKey}>
              {SKILL_META.map((skill, idx) => {
                const isVisible = scores !== null && idx < revealedCount;
                const value = scores ? formatScore(scores[skill.key]) : '--';
                return (
                  <div
                    key={skill.key}
                    className={`flex flex-col items-center justify-center rounded-xl border border-[#9e1c17]/20 bg-white/65 px-1.5 py-2 sm:py-2.5 shadow-sm transition-all duration-300 ${
                      isVisible ? 'scale-100 opacity-100' : 'scale-90 opacity-40'
                    }`}
                  >
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-[#9e1c17]/75">
                      {skill.label}
                    </span>
                    <span className="font-tet-display mt-0.5 text-2xl sm:text-4xl font-bold leading-none tabular-nums text-[#9e1c17]">
                      {isVisible ? value : '•'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div
              aria-live="polite"
              className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs sm:text-sm font-bold text-[#9e1c17]"
            >
              {showAverage && scores ? (
                <>
                  <span className="tabular-nums">
                    Trung bình:{' '}
                    <strong className="font-black text-[#7f1d1d]">
                      {formatAverage(scores.average)}
                    </strong>
                  </span>
                  <span className="rounded-full bg-[#9e1c17] px-2.5 py-0.5 text-[10.5px] sm:text-xs font-black tracking-wide text-amber-50">
                    VSTEP {formatScore(scores.vstepRounded)} · B2
                  </span>
                </>
              ) : (
                <span className="opacity-75">Đang bắn pháo hoa mở điểm...</span>
              )}
            </div>
          </div>
        </div>

        {/* All available schools dynamically loaded from src/data/index.json */}
        <div className="relative z-10 mt-3 sm:mt-4 w-full max-w-3xl">
          <p className="mb-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-[0.12em] text-amber-100/95">
            {schoolsList.length} trường · {totalSpeaking} Speaking · {totalWriting} Writing
          </p>
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {schoolsList.map((school) => (
              <Link
                key={school}
                href={`/prompts?school=${encodeURIComponent(school)}`}
                className="rounded-full border border-amber-200/45 bg-white/12 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[10.5px] sm:text-xs font-bold tracking-wide text-amber-50 backdrop-blur-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-amber-100 hover:text-[#9e1c17] hover:border-amber-100"
              >
                {school}
              </Link>
            ))}
          </div>
        </div>

        {/* 3 Clean CTA Buttons */}
        <div className="relative z-10 mt-4 sm:mt-6 flex w-full max-w-2xl flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 sm:gap-3.5">
          {/* 1. Trang Đề Thi (Cream-Gold Button with Crimson Text) */}
          <Link
            href="/prompts"
            className="btn-vstep-hero group inline-flex h-10 sm:h-12 items-center justify-center gap-2 rounded-xl px-6 sm:px-7 text-xs sm:text-sm font-black tracking-tight transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 active:scale-96 cursor-pointer"
          >
            <Database className="h-4 w-4 shrink-0" />
            <span>Trang Đề Thi</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>

          {/* 2. Trang Mindmap (Translucent Glass with Cream-Gold Trim) */}
          <Link
            href="/mindmap"
            className="group inline-flex h-10 sm:h-12 items-center justify-center gap-2 rounded-xl border border-amber-200/60 bg-white/12 px-6 sm:px-7 text-xs sm:text-sm font-black tracking-tight text-amber-50 backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/22 hover:border-amber-200 active:scale-96 cursor-pointer"
          >
            <Lightbulb className="h-4 w-4 shrink-0 text-amber-200 transition-transform duration-300 group-hover:scale-115 group-hover:rotate-6" />
            <span>Trang Mindmap</span>
          </Link>

          {/* 3. Trang Dating (Spring Blossom Pink + White Heart) */}
          <Link
            href="/dating"
            className="btn-dating-pink group inline-flex h-10 sm:h-12 items-center justify-center gap-2 rounded-xl px-6 sm:px-7 text-xs sm:text-sm font-black tracking-tight transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 active:scale-96 cursor-pointer"
          >
            <Heart className="h-4 w-4 shrink-0 fill-white text-white transition-transform duration-300 group-hover:scale-115" />
            <span>Trang Dating</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
