'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Heart,
  Maximize2,
  Minimize2,
  RotateCcw,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import { ExamToolsBar } from '@/components/ExamToolsBar';

export interface SwipeDeckActiveItem<T> {
  item: T;
  lapses: number;
  isReview: boolean;
}

interface CooldownItem<T> {
  item: T;
  lapses: number;
  dueAt: number;
}

interface DeckSessionState<T> {
  activeQueue: SwipeDeckActiveItem<T>[];
  cooldownQueue: CooldownItem<T>[];
  masteredCount: number;
  totalReviewed: number;
}

export type SwipePhase = 'idle' | 'stamp' | 'fly';

export interface SwipeDeckShellProps<T extends { id: string }> {
  items: T[];
  onExit: () => void;
  /** Optional deterministic or custom ordering function for initial load & restart. Defaults to crypto random shuffle. */
  initialOrderFn?: (items: T[], avoidFirstId?: string | null) => T[];
  /** Render the content inside the active swipeable card */
  renderCard: (ctx: {
    active: SwipeDeckActiveItem<T>;
    swipePhase: SwipePhase;
    isDragging: boolean;
  }) => React.ReactNode;
  /** Optional tap handler (fires only on clean tap/click, never after drag/swipe) */
  onCardTap?: (item: T) => void;
  /** Optional Space key handler (e.g., flip flashcard) */
  onSpaceKey?: (item: T) => void;
  /** Optional callback whenever the current top card changes (id or lapse) */
  onCardChange?: (active: SwipeDeckActiveItem<T> | null) => void;
  /** Optional custom keydown handler (return true if handled) */
  onExtraKeyDown?: (e: KeyboardEvent, active: SwipeDeckActiveItem<T> | null, swipePhase: SwipePhase) => boolean;
  /** Optional extra controls rendered on the left floating strip (next to progress pill) */
  topLeftExtra?: (ctx: {
    active: SwipeDeckActiveItem<T> | null;
    swipePhase: SwipePhase;
  }) => React.ReactNode;
  /** Optional extra controls rendered on the right floating strip (before Shuffle/Fullscreen/Close) */
  topRightExtra?: (ctx: {
    active: SwipeDeckActiveItem<T> | null;
    swipePhase: SwipePhase;
    isFullscreen: boolean;
  }) => React.ReactNode;
  /** Optional desktop right side-pane (e.g. ExamHintDrawer in /dating) */
  sidePane?: (ctx: { active: SwipeDeckActiveItem<T> | null }) => React.ReactNode;
  /** Show ExamToolsBar when fullscreen (default: true) */
  showExamToolsInFullscreen?: boolean;
  /** Card max width Tailwind class (default: 'max-w-2xl') */
  cardMaxWidthClass?: string;
  /** Allow inner vertical scroll vs fixed centered card wrapper (default: true) */
  scrollableCardBody?: boolean;
  /** Custom UI text labels */
  labels?: {
    deckName?: string;
    rightStamp?: string;
    leftStamp?: string;
    rightButton?: string;
    leftButton?: string;
    rightTitle?: string;
    leftTitle?: string;
    cooldownItemUnit?: string;
    completedTitle?: string;
    completedItemUnit?: string;
    completedExitText?: string;
    exitAriaLabel?: string;
  };
}

const SWIPE_THRESHOLD = 90;
const BUTTON_STAMP_HOLD_MS = 270;
const DRAG_STAMP_HOLD_MS = 90;
const FLY_OFF_DURATION_MS = 320;

function getAnkiDelaySeconds(nextLapses: number): number {
  if (nextLapses <= 1) return 20;
  if (nextLapses === 2) return 45;
  return 90;
}

export function cryptoRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    window.crypto.getRandomValues(buf);
    return buf[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

export function cryptoShuffleItems<T extends { id: string }>(
  list: T[],
  avoidFirstId?: string | null
): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = cryptoRandomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (arr.length > 1 && avoidFirstId && arr[0].id === avoidFirstId) {
    const swapIdx = 1 + cryptoRandomInt(arr.length - 1);
    [arr[0], arr[swapIdx]] = [arr[swapIdx], arr[0]];
  }
  return arr;
}

function createInitialSession<T extends { id: string }>(
  items: T[],
  initialOrderFn?: (items: T[], avoidFirstId?: string | null) => T[],
  avoidFirstId?: string | null
): DeckSessionState<T> {
  const ordered = initialOrderFn
    ? initialOrderFn(items, avoidFirstId)
    : cryptoShuffleItems(items, avoidFirstId);

  return {
    activeQueue: ordered.map((item) => ({ item, lapses: 0, isReview: false })),
    cooldownQueue: [],
    masteredCount: 0,
    totalReviewed: 0,
  };
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function SwipeDeckShell<T extends { id: string }>({
  items,
  onExit,
  initialOrderFn,
  renderCard,
  onCardTap,
  onSpaceKey,
  onCardChange,
  onExtraKeyDown,
  topLeftExtra,
  topRightExtra,
  sidePane,
  showExamToolsInFullscreen = true,
  cardMaxWidthClass = 'max-w-2xl',
  scrollableCardBody = true,
  labels,
}: SwipeDeckShellProps<T>) {
  const ui = {
    deckName: labels?.deckName ?? 'Dating',
    rightStamp: labels?.rightStamp ?? 'ĐÃ HIỂU',
    leftStamp: labels?.leftStamp ?? 'CHƯA HIỂU',
    rightButton: labels?.rightButton ?? 'Đã hiểu',
    leftButton: labels?.leftButton ?? 'Chưa hiểu',
    rightTitle: labels?.rightTitle ?? 'Đã hiểu thẻ này (→)',
    leftTitle: labels?.leftTitle ?? 'Chưa hiểu — Ôn lại sau',
    cooldownItemUnit: labels?.cooldownItemUnit ?? 'đề',
    completedTitle: labels?.completedTitle ?? 'Hoàn thành toàn bộ bộ thẻ!',
    completedItemUnit: labels?.completedItemUnit ?? 'đề',
    completedExitText: labels?.completedExitText ?? 'Quay lại',
    exitAriaLabel: labels?.exitAriaLabel ?? 'Thoát phiên học',
  };

  const [session, setSession] = useState<DeckSessionState<T>>(() =>
    createInitialSession(items, initialOrderFn)
  );
  const { activeQueue, cooldownQueue, masteredCount, totalReviewed } = session;
  const [now, setNow] = useState(() => Date.now());

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [decisionDir, setDecisionDir] = useState<'left' | 'right' | null>(null);
  const [swipePhase, setSwipePhase] = useState<SwipePhase>('idle');
  const timersRef = useRef<number[]>([]);
  const cardRef = useRef<HTMLElement | null>(null);
  const swipePhaseRef = useRef<SwipePhase>('idle');
  const lastDragEndedAtRef = useRef<number>(0);

  const touchStateRef = useRef<{
    touchId: number | null;
    startX: number;
    startY: number;
    lastDx: number;
    startTime: number;
    lock: 'none' | 'horizontal' | 'vertical';
  }>({
    touchId: null,
    startX: 0,
    startY: 0,
    lastDx: 0,
    startTime: 0,
    lock: 'none',
  });

  const mouseStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastDx: number;
    startTime: number;
    lock: 'none' | 'horizontal' | 'vertical';
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastDx: 0,
    startTime: 0,
    lock: 'none',
  });

  useEffect(() => {
    swipePhaseRef.current = swipePhase;
  }, [swipePhase]);

  const clearAnimationTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const exitNativeFullscreen = useCallback(() => {
    try {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      if (document.fullscreenElement) {
        void document.exitFullscreen?.();
      } else if (doc.webkitFullscreenElement) {
        void doc.webkitExitFullscreen?.();
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    return () => {
      clearAnimationTimers();
      exitNativeFullscreen();
    };
  }, [clearAnimationTimers, exitNativeFullscreen]);

  useEffect(() => {
    const handleFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const nativeActive = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
      if (!nativeActive) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  const handleExitApp = useCallback(() => {
    exitNativeFullscreen();
    onExit();
  }, [exitNativeFullscreen, onExit]);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;

    if (isFullscreen) {
      setIsFullscreen(false);
      exitNativeFullscreen();
      return;
    }

    setIsFullscreen(true);
    try {
      if (el?.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el?.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
    } catch {
      // Keep CSS edge-to-edge fullscreen active
    }
  }, [exitNativeFullscreen, isFullscreen]);

  // 1-second Anki countdown ticker
  useEffect(() => {
    if (cooldownQueue.length === 0) return;

    const timer = window.setInterval(() => {
      const currentTime = Date.now();
      setNow(currentTime);

      setSession((prev) => {
        const dueItems = prev.cooldownQueue.filter((entry) => entry.dueAt <= currentTime);
        if (dueItems.length === 0) return prev;

        const remainingCooldown = prev.cooldownQueue.filter((entry) => entry.dueAt > currentTime);
        const promoted: SwipeDeckActiveItem<T>[] = dueItems
          .sort((a, b) => a.dueAt - b.dueAt)
          .map((entry) => ({
            item: entry.item,
            lapses: entry.lapses,
            isReview: true,
          }));

        const nextActive =
          prev.activeQueue.length === 0
            ? promoted
            : [prev.activeQueue[0], ...promoted, ...prev.activeQueue.slice(1)];

        return {
          ...prev,
          activeQueue: nextActive,
          cooldownQueue: remainingCooldown,
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [cooldownQueue.length]);

  const currentCard = activeQueue[0] ?? null;
  const nextCard = activeQueue[1] ?? null;
  const thirdCard = activeQueue[2] ?? null;

  const activeCardKey = currentCard ? `${currentCard.item.id}-${currentCard.lapses}` : '';

  const onCardChangeRef = useRef(onCardChange);
  useEffect(() => {
    onCardChangeRef.current = onCardChange;
  }, [onCardChange]);

  useEffect(() => {
    onCardChangeRef.current?.(currentCard);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCardKey]);

  const commitSwipe = useCallback(
    (direction: 'left' | 'right', fromDrag = false) => {
      if (!currentCard || swipePhase !== 'idle') return;

      clearAnimationTimers();
      setIsDragging(false);
      setDecisionDir(direction);
      setSwipePhase('stamp');

      const holdMs = fromDrag ? DRAG_STAMP_HOLD_MS : BUTTON_STAMP_HOLD_MS;

      const flyTimer = window.setTimeout(() => {
        setSwipePhase('fly');
      }, holdMs);

      const doneTimer = window.setTimeout(() => {
        const actionTime = Date.now();
        setNow(actionTime);

        setSession((prev) => {
          const card = prev.activeQueue[0];
          if (!card) return prev;
          const restActive = prev.activeQueue.slice(1);

          if (direction === 'right') {
            return {
              ...prev,
              activeQueue: restActive,
              masteredCount: prev.masteredCount + 1,
              totalReviewed: prev.totalReviewed + 1,
            };
          }

          const nextLapses = card.lapses + 1;
          const dueAt = actionTime + getAnkiDelaySeconds(nextLapses) * 1000;
          return {
            ...prev,
            activeQueue: restActive,
            cooldownQueue: [
              ...prev.cooldownQueue,
              { item: card.item, lapses: nextLapses, dueAt },
            ],
            totalReviewed: prev.totalReviewed + 1,
          };
        });

        setDragX(0);
        setDecisionDir(null);
        setSwipePhase('idle');
      }, holdMs + FLY_OFF_DURATION_MS);

      timersRef.current = [flyTimer, doneTimer];
    },
    [clearAnimationTimers, currentCard, swipePhase]
  );

  const handlePullNextCooldownNow = useCallback(() => {
    setSession((prev) => {
      if (prev.cooldownQueue.length === 0) return prev;
      const sorted = [...prev.cooldownQueue].sort((a, b) => a.dueAt - b.dueAt);
      const [earliest, ...rest] = sorted;
      return {
        ...prev,
        activeQueue: [
          ...prev.activeQueue,
          { item: earliest.item, lapses: earliest.lapses, isReview: true },
        ],
        cooldownQueue: rest,
      };
    });
  }, []);

  const handleRestartSession = useCallback(() => {
    clearAnimationTimers();
    const prevFirst = activeQueue[0]?.item.id ?? null;
    setSession(createInitialSession(items, initialOrderFn, prevFirst));
    setDragX(0);
    setIsDragging(false);
    setDecisionDir(null);
    setSwipePhase('idle');
    setNow(Date.now());
  }, [activeQueue, clearAnimationTimers, initialOrderFn, items]);

  const handleShuffleRemaining = useCallback(() => {
    if (swipePhase !== 'idle' || activeQueue.length <= 1) return;
    clearAnimationTimers();
    setSession((prev) => {
      if (prev.activeQueue.length <= 1) return prev;
      const currentFirstId = prev.activeQueue[0]?.item.id;
      const arr = [...prev.activeQueue];
      for (let i = arr.length - 1; i > 0; i -= 1) {
        const j = cryptoRandomInt(i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      if (currentFirstId && arr[0].item.id === currentFirstId) {
        const swapIdx = 1 + cryptoRandomInt(arr.length - 1);
        [arr[0], arr[swapIdx]] = [arr[swapIdx], arr[0]];
      }
      return {
        ...prev,
        activeQueue: arr,
      };
    });
    setDragX(0);
    setIsDragging(false);
    setDecisionDir(null);
  }, [activeQueue.length, clearAnimationTimers, swipePhase]);

  // Desktop keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isFormControl =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isFormControl) return;

      if (onExtraKeyDown?.(e, currentCard, swipePhase)) {
        return;
      }

      if (e.key === 'Escape') {
        if (isFullscreen) {
          void toggleFullscreen();
        } else {
          handleExitApp();
        }
        return;
      }
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }
      if (!currentCard || swipePhase !== 'idle') return;
      if (e.code === 'Space' && onSpaceKey) {
        e.preventDefault();
        onSpaceKey(currentCard.item);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        commitSwipe('right', false);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        commitSwipe('left', false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    commitSwipe,
    currentCard,
    handleExitApp,
    isFullscreen,
    onExtraKeyDown,
    onSpaceKey,
    swipePhase,
    toggleFullscreen,
  ]);

  const commitSwipeRef = useRef(commitSwipe);
  useEffect(() => {
    commitSwipeRef.current = commitSwipe;
  }, [commitSwipe]);

  // Native Touch swipe listeners ({ passive: false }) for rock-solid mobile swiping + vertical scroll
  useEffect(() => {
    const el = cardRef.current;
    if (!el || !activeCardKey) return;

    const resetTouch = () => {
      touchStateRef.current.touchId = null;
      touchStateRef.current.lock = 'none';
      touchStateRef.current.lastDx = 0;
      setIsDragging(false);
      setDragX(0);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (document.getElementById('vstep-main-content')?.dataset.vstepHighlightMode === 'true') return;
      if (swipePhaseRef.current !== 'idle' || e.touches.length !== 1) return;
      const touch = e.touches[0];
      touchStateRef.current = {
        touchId: touch.identifier,
        startX: touch.clientX,
        startY: touch.clientY,
        lastDx: 0,
        startTime: performance.now(),
        lock: 'none',
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      const st = touchStateRef.current;
      if (st.touchId === null || swipePhaseRef.current !== 'idle') return;

      let touch: Touch | undefined;
      for (let i = 0; i < e.touches.length; i += 1) {
        if (e.touches[i].identifier === st.touchId) {
          touch = e.touches[i];
          break;
        }
      }
      if (!touch) return;

      const dx = touch.clientX - st.startX;
      const dy = touch.clientY - st.startY;

      if (st.lock === 'none') {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.1) {
          st.lock = 'horizontal';
          setIsDragging(true);
        } else {
          st.lock = 'vertical';
          return;
        }
      }

      if (st.lock === 'horizontal') {
        if (e.cancelable) e.preventDefault();
        st.lastDx = dx;
        setDragX(dx);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const st = touchStateRef.current;
      if (st.touchId === null) return;

      let endedTouch: Touch | undefined;
      for (let i = 0; i < e.changedTouches.length; i += 1) {
        if (e.changedTouches[i].identifier === st.touchId) {
          endedTouch = e.changedTouches[i];
          break;
        }
      }
      if (!endedTouch) return;

      const wasHorizontal = st.lock === 'horizontal';
      const wasVertical = st.lock === 'vertical';
      const dx = endedTouch.clientX - st.startX;
      const dy = endedTouch.clientY - st.startY;
      const finalDx = Math.abs(dx) > 0 ? dx : st.lastDx;
      const elapsed = Math.max(1, performance.now() - st.startTime);
      const velocity = Math.abs(finalDx) / elapsed;

      st.touchId = null;
      st.lock = 'none';
      st.lastDx = 0;

      if (wasVertical || Math.abs(dx) > 8 || Math.abs(dy) > 8) {
        lastDragEndedAtRef.current = performance.now();
      }

      if (!wasHorizontal) return;

      const dynamicThreshold = Math.min(82, Math.max(58, window.innerWidth * 0.22));
      const shouldCommit =
        Math.abs(finalDx) >= dynamicThreshold ||
        (velocity > 0.32 && Math.abs(finalDx) > 32);

      if (shouldCommit) {
        commitSwipeRef.current(finalDx > 0 ? 'right' : 'left', true);
      } else {
        setIsDragging(false);
        setDragX(0);
      }
    };

    const handleTouchCancel = () => {
      resetTouch();
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [activeCardKey]);

  // Desktop mouse horizontal swipe
  const handleMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (document.getElementById('vstep-main-content')?.dataset.vstepHighlightMode === 'true') return;
    if (swipePhaseRef.current !== 'idle' || !currentCard || e.button !== 0) return;

    mouseStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastDx: 0,
      startTime: performance.now(),
      lock: 'none',
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const st = mouseStateRef.current;
      if (!st.active || swipePhaseRef.current !== 'idle') return;

      const dx = moveEvent.clientX - st.startX;
      const dy = moveEvent.clientY - st.startY;

      if (st.lock === 'none') {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.2) {
          st.lock = 'horizontal';
          setIsDragging(true);
        } else {
          st.lock = 'vertical';
          return;
        }
      }

      if (st.lock === 'horizontal') {
        st.lastDx = dx;
        setDragX(dx);
      }
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);

      const st = mouseStateRef.current;
      const wasHorizontal = st.lock === 'horizontal';
      const wasVertical = st.lock === 'vertical';
      const finalDx = st.lastDx;
      const elapsed = Math.max(1, performance.now() - st.startTime);
      const velocity = Math.abs(finalDx) / elapsed;

      st.active = false;
      st.lock = 'none';
      st.lastDx = 0;

      if (wasHorizontal || wasVertical) {
        lastDragEndedAtRef.current = performance.now();
      }

      if (!wasHorizontal) return;

      const shouldCommit =
        Math.abs(finalDx) >= SWIPE_THRESHOLD || (velocity > 0.42 && Math.abs(finalDx) > 40);

      if (shouldCommit) {
        commitSwipeRef.current(finalDx > 0 ? 'right' : 'left', true);
      } else {
        setIsDragging(false);
        setDragX(0);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleCardClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!onCardTap || !currentCard || swipePhase !== 'idle') return;
    if (performance.now() - lastDragEndedAtRef.current < 260) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;
    if (typeof window !== 'undefined' && window.getSelection()?.toString()) return;
    onCardTap(currentCard.item);
  };

  const nearestCooldown = useMemo(() => {
    if (cooldownQueue.length === 0) return null;
    return cooldownQueue.reduce((min, entry) => (entry.dueAt < min.dueAt ? entry : min), cooldownQueue[0]);
  }, [cooldownQueue]);

  const nearestRemainingMs = nearestCooldown ? Math.max(0, nearestCooldown.dueAt - now) : 0;

  const totalItems = items.length;
  const progressPct = totalItems > 0 ? Math.round((masteredCount / totalItems) * 100) : 0;
  const nextAnkiSeconds = currentCard ? getAnkiDelaySeconds(currentCard.lapses + 1) : 20;

  let effectiveX = dragX;
  let rotateDeg = Math.max(-16, Math.min(16, dragX / 18));
  let cardOpacity = 1;

  if (swipePhase === 'stamp' && decisionDir) {
    effectiveX = decisionDir === 'right' ? Math.max(dragX, 54) : Math.min(dragX, -54);
    rotateDeg = decisionDir === 'right' ? 6 : -6;
    cardOpacity = 1;
  } else if (swipePhase === 'fly' && decisionDir) {
    effectiveX = decisionDir === 'right' ? 560 : -560;
    rotateDeg = decisionDir === 'right' ? 22 : -22;
    cardOpacity = 0;
  }

  const likeOpacity =
    decisionDir === 'right'
      ? 1
      : Math.max(0, Math.min(1, (dragX - 16) / 80));
  const nopeOpacity =
    decisionDir === 'left'
      ? 1
      : Math.max(0, Math.min(1, (-dragX - 16) / 80));

  const isStampHighlightRight = decisionDir === 'right' || dragX > 45;
  const isStampHighlightLeft = decisionDir === 'left' || dragX < -45;

  return (
    <div
      ref={containerRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[60] flex flex-col md:flex-row h-[100dvh] w-screen bg-background text-foreground overflow-hidden overscroll-none'
          : 'fixed inset-x-0 top-0 bottom-12 z-40 flex flex-col md:flex-row bg-background text-foreground overflow-hidden overscroll-none animate-fade-in'
      }
    >
      {/* Left Main Area */}
      <div className="relative flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        {/* Razor-thin 2px top progress hairline */}
        <div className="shrink-0 h-0.5 w-full bg-muted overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-pink-500 via-rose-500 to-sky-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* FLOATING SLIM TOP OVERLAY STRIP */}
        <div className="pointer-events-none absolute inset-x-0 top-1 z-30 mx-auto flex w-full max-w-3xl items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-4 pt-[env(safe-area-inset-top)]">
          {/* Left Floating Group */}
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 rounded-full border border-border/80 bg-card/90 backdrop-blur-md px-2 py-1 shadow-xs shrink-0">
              <span
                title={ui.deckName}
                className="btn-dating-pink grid h-5 w-5 shrink-0 place-items-center rounded-full"
              >
                <Heart className="h-2.5 w-2.5 fill-white text-white" />
              </span>
              <span className="hidden sm:inline text-[10.5px] font-black tracking-tight text-muted-foreground">
                {ui.deckName}
              </span>
              <span className="h-3 w-px bg-border/80 hidden sm:inline-block" />
              <span className="text-[11px] font-extrabold tabular-nums text-pink-600 dark:text-pink-400">
                {masteredCount}/{totalItems}
              </span>

              {cooldownQueue.length > 0 && (
                <>
                  <span className="h-3 w-px bg-border/80" />
                  <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold text-amber-600 dark:text-amber-400">
                    <Clock className="h-3 w-3 animate-pulse" />
                    <span>
                      {cooldownQueue.length} · {formatCountdown(nearestRemainingMs)}
                    </span>
                  </span>
                </>
              )}
            </div>

            {topLeftExtra?.({ active: currentCard, swipePhase })}
          </div>

          {/* Right Floating Controls */}
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
            {isFullscreen && showExamToolsInFullscreen && <ExamToolsBar inlineOnly />}
            {topRightExtra?.({ active: currentCard, swipePhase, isFullscreen })}
            {activeQueue.length > 1 && (
              <button
                type="button"
                onClick={handleShuffleRemaining}
                disabled={swipePhase !== 'idle'}
                title="Trộn ngẫu nhiên lại bộ thẻ đang học"
                aria-label="Trộn ngẫu nhiên lại bộ thẻ"
                className="btn-negative-pill grid h-7.5 w-7.5 place-items-center rounded-full transition active:scale-95 cursor-pointer disabled:opacity-50"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              title={isFullscreen ? 'Thu nhỏ màn hình (F)' : 'Phóng toàn màn hình (F)'}
              aria-label={isFullscreen ? 'Thu nhỏ màn hình' : 'Phóng toàn màn hình'}
              className="btn-negative-pill grid h-7.5 w-7.5 place-items-center rounded-full transition active:scale-95 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleExitApp}
              title="Thoát phiên học (Esc)"
              aria-label={ui.exitAriaLabel}
              className="btn-negative-pill grid h-7.5 w-7.5 place-items-center rounded-full transition active:scale-95 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* HERO CONTENT AREA */}
        <div
          className={`relative flex-1 min-h-0 flex items-center justify-center px-2.5 sm:px-4 overflow-hidden select-none pt-[calc(env(safe-area-inset-top)+2.75rem)] ${
            isFullscreen
              ? 'pb-[calc(env(safe-area-inset-bottom)+4.35rem)]'
              : 'pb-16'
          }`}
        >
          {/* Subtle ambient tint */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(236,72,153,0.06),transparent_55%),radial-gradient(circle_at_50%_100%,rgba(2,132,199,0.06),transparent_55%)] dark:bg-[radial-gradient(circle_at_50%_0%,rgba(236,72,153,0.12),transparent_55%),radial-gradient(circle_at_50%_100%,rgba(14,165,233,0.10),transparent_55%)]" />

          {currentCard ? (
            <div className={`relative w-full ${cardMaxWidthClass} h-full flex items-center justify-center`}>
              {/* Subtle stacked card preview underneath */}
              {thirdCard && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-2 bottom-0 rounded-2xl border border-border/50 bg-card/50 shadow-xs scale-[0.95] translate-y-2 opacity-45"
                />
              )}
              {nextCard && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-2 top-1 bottom-0 rounded-2xl border border-border/75 bg-card/85 shadow-sm transition-all duration-300 ${
                    swipePhase === 'fly'
                      ? 'scale-[0.99] translate-y-0 opacity-95'
                      : 'scale-[0.975] translate-y-1 opacity-75'
                  }`}
                />
              )}

              {/* Active Swipeable Card */}
              <article
                ref={cardRef}
                key={activeCardKey}
                onMouseDown={handleMouseDown}
                onClick={handleCardClick}
                style={{
                  transform: `translate3d(${effectiveX}px, ${Math.abs(effectiveX) * 0.03}px, 0) rotate(${rotateDeg}deg)`,
                  opacity: cardOpacity,
                  transition: isDragging
                    ? 'none'
                    : swipePhase === 'stamp'
                      ? 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, box-shadow 0.2s ease'
                      : 'transform 0.32s cubic-bezier(0.32, 0.08, 0.24, 1), opacity 0.28s ease',
                }}
                className={`relative z-10 flex h-full w-full flex-col rounded-2xl border-2 bg-card shadow-lg overflow-hidden cursor-grab active:cursor-grabbing ${
                  isStampHighlightRight
                    ? 'border-pink-500/80 shadow-pink-500/20'
                    : isStampHighlightLeft
                      ? 'border-amber-500/80 shadow-amber-500/20'
                      : 'border-border'
                }`}
              >
                {/* Soft color wash overlay during decision */}
                {likeOpacity > 0.05 && (
                  <div
                    style={{ opacity: likeOpacity * 0.16 }}
                    className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-br from-pink-500 via-rose-500/50 to-transparent"
                  />
                )}
                {nopeOpacity > 0.05 && (
                  <div
                    style={{ opacity: nopeOpacity * 0.16 }}
                    className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-bl from-amber-500 via-rose-500/40 to-transparent"
                  />
                )}

                {/* Decision Stamps */}
                {likeOpacity > 0.04 && (
                  <div
                    style={{ opacity: likeOpacity }}
                    className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center ${
                      decisionDir === 'right' ? 'animate-stamp-pop' : ''
                    }`}
                  >
                    <div className="-rotate-10 rounded-2xl border-4 border-pink-500 bg-card/92 dark:bg-slate-950/90 px-5 py-2.5 shadow-2xl backdrop-blur-sm">
                      <span className="flex items-center gap-2 text-2xl sm:text-3xl font-black tracking-wider text-pink-600 dark:text-pink-400">
                        <Heart className="h-7 w-7 fill-current" />
                        {ui.rightStamp}
                      </span>
                    </div>
                  </div>
                )}

                {nopeOpacity > 0.04 && (
                  <div
                    style={{ opacity: nopeOpacity }}
                    className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center ${
                      decisionDir === 'left' ? 'animate-stamp-pop' : ''
                    }`}
                  >
                    <div className="rotate-10 rounded-2xl border-4 border-amber-500 bg-card/92 dark:bg-slate-950/90 px-5 py-2.5 shadow-2xl backdrop-blur-sm">
                      <span className="flex items-center gap-2 text-xl sm:text-2xl font-black tracking-wider text-amber-600 dark:text-amber-400">
                        <X className="h-7 w-7 stroke-[3]" />
                        {ui.leftStamp} · +{nextAnkiSeconds}s
                      </span>
                    </div>
                  </div>
                )}

                {/* Card Body */}
                {scrollableCardBody ? (
                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-3.5 sm:px-6 sm:py-5 select-none sm:select-text">
                    {renderCard({ active: currentCard, swipePhase, isDragging })}
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                    {renderCard({ active: currentCard, swipePhase, isDragging })}
                  </div>
                )}
              </article>
            </div>
          ) : cooldownQueue.length > 0 ? (
            /* ANKI WAITING CARD */
            <div className="relative z-10 flex w-full max-w-md flex-col items-center rounded-2xl border border-border bg-card p-6 text-center shadow-lg space-y-4">
              <div className="grid h-16 w-16 place-items-center rounded-full border border-amber-400/50 bg-amber-500/12 text-amber-600 dark:text-amber-400">
                <Clock className="h-8 w-8 animate-timer-tick" />
              </div>

              <div className="space-y-1">
                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Hàng chờ Anki đang đếm ngược
                </p>
                <p className="font-mono text-4xl font-black tabular-nums text-foreground">
                  {formatCountdown(nearestRemainingMs)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Còn <strong>{cooldownQueue.length} {ui.cooldownItemUnit}</strong> chưa thuộc sẽ tự động quay lại ngay khi hết giờ.
                </p>
              </div>

              <button
                type="button"
                onClick={handlePullNextCooldownNow}
                className="btn-dating-pink inline-flex h-10 items-center gap-2 rounded-full px-5 text-xs font-black transition hover:brightness-110 active:scale-95 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>Ôn ngay thẻ tiếp theo</span>
              </button>
            </div>
          ) : (
            /* COMPLETED CARD */
            <div className="relative z-10 flex w-full max-w-md flex-col items-center rounded-2xl border border-border bg-card p-6 text-center shadow-lg space-y-4">
              <div className="btn-dating-pink grid h-16 w-16 place-items-center rounded-full">
                <CheckCircle2 className="h-8 w-8 text-white" />
              </div>

              <div className="space-y-1">
                <h2 className="text-lg font-black text-foreground">
                  {ui.completedTitle}
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Bạn đã hoàn thành <strong className="text-foreground">{masteredCount}/{totalItems}</strong> {ui.completedItemUnit} sau{' '}
                  <strong className="text-foreground">{totalReviewed}</strong> lượt ôn tập.
                </p>
              </div>

              <div className="flex w-full items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleRestartSession}
                  className="btn-metallic-silver inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-black transition active:scale-95 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Học lại</span>
                </button>
                <button
                  type="button"
                  onClick={handleExitApp}
                  className="btn-dating-pink inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-black transition hover:brightness-110 active:scale-95 cursor-pointer"
                >
                  <span>{ui.completedExitText}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* FLOATING COMPACT BOTTOM ACTION PILLS */}
        {currentCard && (
          <div
            className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-center justify-center px-3 ${
              isFullscreen ? 'pb-[max(0.65rem,env(safe-area-inset-bottom))]' : 'pb-1.5'
            }`}
          >
            <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-4">
              <button
                type="button"
                onClick={() => commitSwipe('left', false)}
                disabled={swipePhase !== 'idle'}
                title={`${ui.leftTitle} ${nextAnkiSeconds}s (←)`}
                aria-label={`${ui.leftButton}, đưa vào hàng chờ ôn lại`}
                className="btn-metallic-silver group flex h-11 sm:h-12 items-center gap-1.5 sm:gap-2 rounded-full px-3.5 sm:px-5 text-xs sm:text-[13px] font-black transition-transform duration-200 active:scale-95 cursor-pointer disabled:opacity-60"
              >
                <X className="h-4.5 w-4.5 stroke-[3] text-rose-600 dark:text-rose-400" />
                <span>{ui.leftButton}</span>
                <span className="rounded-full bg-amber-500/18 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300">
                  +{nextAnkiSeconds}s
                </span>
              </button>

              <button
                type="button"
                onClick={() => commitSwipe('right', false)}
                disabled={swipePhase !== 'idle'}
                title={ui.rightTitle}
                aria-label={ui.rightButton}
                className="btn-dating-pink group flex h-11 sm:h-12 items-center gap-1.5 sm:gap-2 rounded-full px-5 sm:px-6 text-xs sm:text-[13px] font-black transition-transform duration-200 hover:scale-104 active:scale-95 cursor-pointer disabled:opacity-60"
              >
                <Heart className="h-4.5 w-4.5 fill-white text-white transition-transform duration-200 group-hover:scale-115" />
                <span>{ui.rightButton}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Optional Desktop Side Pane */}
      {sidePane?.({ active: currentCard })}
    </div>
  );
}
