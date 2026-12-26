'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Clock, Database, Heart, Lightbulb, Sparkles } from 'lucide-react';

// Target: 08:00:00 sáng ngày mai 27/12/2026 (GMT+7) — Kỳ thi VSTEP tại DTHU
const DTHU_EXAM_TARGET_MS = new Date('2026-12-27T08:00:00+07:00').getTime();

/** Traditional Vietnamese geometric corner ornament (Hồi văn Tết góc khung) */
function CornerOrnament({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none h-12 w-12 sm:h-20 sm:w-20 lg:h-24 lg:w-24 text-amber-200/80 select-none ${className ?? ''}`}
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
        className="pointer-events-none absolute top-16 right-10 sm:top-20 sm:right-20 h-10 w-10 sm:h-16 sm:w-16 text-amber-200/60 select-none"
      >
        {Array.from({ length: 12 }).map((_, i) => (
          <g key={i} transform={`rotate(${i * 30} 32 32)`}>
            <line x1="32" y1="24" x2="32" y2="10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="32" cy="7" r="1.5" fill="currentColor" />
          </g>
        ))}
        <circle cx="32" cy="32" r="4" stroke="currentColor" strokeWidth="1.2" />
      </svg>

      {/* Delicate golden firework at bottom-left */}
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 left-12 sm:bottom-16 sm:left-28 h-10 w-10 sm:h-14 sm:w-14 text-amber-200/45 select-none hidden sm:block"
      >
        {Array.from({ length: 12 }).map((_, i) => (
          <g key={i} transform={`rotate(${i * 30} 32 32)`}>
            <line x1="32" y1="24" x2="32" y2="10" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            <circle cx="32" cy="7" r="1.4" fill="currentColor" />
          </g>
        ))}
      </svg>

      {/* Delicate golden stylized apricot twig on card right edge */}
      <svg
        viewBox="0 0 150 110"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 h-24 sm:h-36 lg:h-44 w-auto text-amber-100/85 select-none hidden sm:block"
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
        className="pointer-events-none absolute left-0 bottom-8 h-24 sm:h-36 lg:h-44 w-auto text-amber-100/85 select-none hidden sm:block"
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

interface CountdownState {
  hours: string;
  minutes: string;
  seconds: string;
  isDone: boolean;
}

function computeCountdown(nowMs: number): CountdownState {
  const diff = Math.max(0, DTHU_EXAM_TARGET_MS - nowMs);
  if (diff <= 0) {
    return { hours: '00', minutes: '00', seconds: '00', isDone: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    isDone: false,
  };
}

/** Cream-gold Tết Plaque showing real-time HH:MM:SS countdown to DTHU exam (08:00 AM tomorrow, 27/12/2026) */
function DthuTetPlaqueCountdown() {
  const [countdown, setCountdown] = useState<CountdownState | null>(null);

  useEffect(() => {
    const update = () => setCountdown(computeCountdown(Date.now()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const display = countdown ?? { hours: '--', minutes: '--', seconds: '--', isDone: false };

  return (
    <div className="tet-plaque mt-5 sm:mt-7 w-full max-w-[500px] rounded-full px-6 py-3 sm:px-9 sm:py-4 text-[#9e1c17]">
      <div className="flex items-center justify-center gap-1.5 text-[10.5px] sm:text-xs font-bold uppercase tracking-[0.15em] text-[#9e1c17]/85">
        <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#b91c1c]" />
        <span>Đếm ngược thi VSTEP tại DTHU · 08:00 sáng 27/12</span>
      </div>

      {display.isDone ? (
        <div className="font-tet-display mt-1 flex items-center justify-center gap-1.5 text-xl sm:text-3xl font-bold uppercase tracking-wider text-[#9e1c17]">
          <Sparkles className="h-5 w-5 shrink-0" />
          <span>Chúc bạn thi DTHU chạm aim B2!</span>
        </div>
      ) : (
        <div
          aria-live="polite"
          className="font-tet-display mt-1 flex items-baseline justify-center gap-1.5 sm:gap-2.5 tabular-nums text-[#9e1c17]"
        >
          <span className="text-3xl sm:text-5xl font-bold tracking-wider">
            {display.hours}
          </span>
          <span className="text-[11px] sm:text-xs font-sans font-bold uppercase opacity-75">giờ</span>
          <span className="text-2xl sm:text-4xl font-bold opacity-70">:</span>
          <span className="text-3xl sm:text-5xl font-bold tracking-wider">
            {display.minutes}
          </span>
          <span className="text-[11px] sm:text-xs font-sans font-bold uppercase opacity-75">phút</span>
          <span className="text-2xl sm:text-4xl font-bold opacity-70">:</span>
          <span className="text-3xl sm:text-5xl font-bold tracking-wider">
            {display.seconds}
          </span>
          <span className="text-[11px] sm:text-xs font-sans font-bold uppercase opacity-75">giây</span>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <section
      aria-label="Trang chủ VSTEP Prep - Tết Nguyên Đán"
      className="fixed inset-x-0 top-0 bottom-12 z-40 flex flex-col items-center justify-center overflow-hidden overscroll-none p-2.5 sm:p-5 lg:p-7 pt-[calc(env(safe-area-inset-top)+0.625rem)] text-center animate-fade-in bg-gradient-to-br from-[#b4dffb] via-[#d7effe] to-[#b4dffb] dark:from-[#081122] dark:via-[#0f1f3a] dark:to-[#081122]"
    >
      {/* Full-canvas Key Visual Crimson Red Tết Card framed by bright spring sky */}
      <div className="tet-hero-card relative z-10 flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[22px] sm:rounded-[30px] px-5 py-6 sm:px-12 sm:py-10 text-amber-50">
        {/* 4 Classic Tết Corner Ornaments */}
        <CornerOrnament className="absolute top-3 left-3 sm:top-5 sm:left-5" />
        <CornerOrnament className="absolute top-3 right-3 sm:top-5 sm:right-5 rotate-90" />
        <CornerOrnament className="absolute bottom-3 right-3 sm:bottom-5 sm:right-5 rotate-180" />
        <CornerOrnament className="absolute bottom-3 left-3 sm:bottom-5 sm:left-5 -rotate-90" />

        {/* Subtle golden clouds, fireworks & stylized apricot twigs inside the card */}
        <CardFestiveAccents />

        {/* Handwritten Vietnamese Script Kicker (matching "Thiết kế" in reference) */}
        <p className="font-tet-script relative z-10 text-3xl sm:text-5xl lg:text-[3.5rem] text-white drop-shadow-[0_3px_12px_rgba(0,0,0,0.28)] leading-none -mb-1 sm:-mb-2">
          Trợ lý chạm aim
        </p>

        {/* Tall Condensed Cream-Gold Display Title (matching "KEY VISUAL" in reference) */}
        <h1 className="font-tet-display relative z-10 text-6xl sm:text-8xl lg:text-[7rem] font-bold uppercase tracking-[0.06em] leading-[1.0] text-vstep-gradient drop-shadow-[0_5px_18px_rgba(80,10,10,0.38)]">
          VSTEP B1–B2
        </h1>

        {/* Cream-Gold Tết Plaque Countdown (matching "TẾT NGUYÊN ĐÁN" banner in reference) */}
        <div className="relative z-10 flex w-full justify-center">
          <DthuTetPlaqueCountdown />
        </div>

        {/* Clean concise subtitle inside the crimson card */}
        <p className="relative z-10 mt-4 sm:mt-6 max-w-xl text-xs sm:text-[15px] leading-relaxed text-amber-100/92 font-medium">
          Ngân hàng đề thi thực tế
          <br />
          Mindmap từ vựng xu hướng · Anki · Không tài khoản, không lưu dữ liệu
        </p>

        {/* 3 Clean CTA Buttons */}
        <div className="relative z-10 mt-5 sm:mt-8 flex w-full max-w-2xl flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3.5">
          {/* 1. Trang Đề Thi (Cream-Gold Button with Crimson Text) */}
          <Link
            href="/prompts"
            className="btn-vstep-hero group inline-flex h-11 sm:h-12.5 items-center justify-center gap-2 rounded-xl px-6 sm:px-7 text-xs sm:text-sm font-black tracking-tight transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 active:scale-96 cursor-pointer"
          >
            <Database className="h-4 w-4 shrink-0" />
            <span>Trang Đề Thi</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>

          {/* 2. Trang Mindmap (Translucent Glass with Cream-Gold Trim) */}
          <Link
            href="/mindmap"
            className="group inline-flex h-11 sm:h-12.5 items-center justify-center gap-2 rounded-xl border border-amber-200/60 bg-white/12 px-6 sm:px-7 text-xs sm:text-sm font-black tracking-tight text-amber-50 backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/22 hover:border-amber-200 active:scale-96 cursor-pointer"
          >
            <Lightbulb className="h-4 w-4 shrink-0 text-amber-200 transition-transform duration-300 group-hover:scale-115 group-hover:rotate-6" />
            <span>Trang Mindmap</span>
          </Link>

          {/* 3. Trang Dating (Spring Blossom Pink + White Heart) */}
          <Link
            href="/dating"
            className="btn-dating-pink group inline-flex h-11 sm:h-12.5 items-center justify-center gap-2 rounded-xl px-6 sm:px-7 text-xs sm:text-sm font-black tracking-tight transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 active:scale-96 cursor-pointer"
          >
            <Heart className="h-4 w-4 shrink-0 fill-white text-white transition-transform duration-300 group-hover:scale-115" />
            <span>Trang Dating</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
