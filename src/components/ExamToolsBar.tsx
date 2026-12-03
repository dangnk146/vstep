'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Pencil } from 'lucide-react';

const FONT_SCALE_STORAGE_KEY = 'vstep_content_font_scale_v1';
const FONT_SCALES = [0.85, 0.92, 1, 1.12, 1.25, 1.4] as const;
const DEFAULT_SCALE_INDEX = 2; // 100%
const HIGHLIGHT_ATTR = 'data-vstep-hl';

function findClosestScaleIndex(value: number): number {
  let bestIdx = DEFAULT_SCALE_INDEX;
  let bestDiff = Infinity;
  FONT_SCALES.forEach((scale, idx) => {
    const diff = Math.abs(scale - value);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

function getMainContainer(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  return document.getElementById('vstep-main-content');
}

function isNodeHighlightable(node: Node, root: HTMLElement): boolean {
  if (!root.contains(node)) return false;
  const el = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
  if (!el) return false;
  if (
    el.closest(
      'input, textarea, select, button, a, script, style, .cm-editor, [data-vstep-no-highlight], aside',
    )
  ) {
    return false;
  }
  if (el.closest(`mark[${HIGHLIGHT_ATTR}="1"]`)) {
    return false;
  }
  return true;
}

function clearAllHighlights(): void {
  if (typeof document === 'undefined') return;
  const marks = document.querySelectorAll<HTMLElement>(`mark[${HIGHLIGHT_ATTR}="1"]`);
  const touchedParents = new Set<Node>();

  marks.forEach((mark) => {
    try {
      const parent = mark.parentNode;
      if (!parent) return;
      while (mark.firstChild) {
        parent.insertBefore(mark.firstChild, mark);
      }
      parent.removeChild(mark);
      touchedParents.add(parent);
    } catch {
      // Ignore if React already unmounted this node
    }
  });

  touchedParents.forEach((parent) => {
    try {
      parent.normalize();
    } catch {
      // Ignore
    }
  });
}

function highlightSelectionInMain(): boolean {
  if (typeof window === 'undefined') return false;
  const root = getMainContainer();
  if (!root) return false;

  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return false;

  const range = selection.getRangeAt(0);
  if (!range.toString().trim()) return false;
  if (!root.contains(range.commonAncestorContainer)) return false;

  const ancestorEl =
    range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
      ? (range.commonAncestorContainer as HTMLElement)
      : range.commonAncestorContainer.parentElement;
  if (!ancestorEl) return false;

  // Reject selections anchored inside interactive form inputs or CodeMirror
  if (ancestorEl.closest('input, textarea, select, .cm-editor, aside')) {
    return false;
  }

  // Collect all intersecting text nodes first so DOM mutation doesn't break the TreeWalker
  const textNodes: Text[] = [];
  if (range.commonAncestorContainer.nodeType === Node.TEXT_NODE) {
    const t = range.commonAncestorContainer as Text;
    if (t.nodeValue && t.nodeValue.trim() && isNodeHighlightable(t, root)) {
      textNodes.push(t);
    }
  } else {
    const walker = document.createTreeWalker(
      range.commonAncestorContainer,
      NodeFilter.SHOW_TEXT,
    );
    let current = walker.nextNode();
    while (current) {
      const textNode = current as Text;
      if (
        textNode.nodeValue &&
        textNode.nodeValue.length > 0 &&
        range.intersectsNode(textNode) &&
        isNodeHighlightable(textNode, root)
      ) {
        textNodes.push(textNode);
      }
      current = walker.nextNode();
    }
  }

  if (textNodes.length === 0) return false;

  let highlightedAny = false;

  for (const textNode of textNodes) {
    const len = textNode.nodeValue?.length ?? 0;
    if (len === 0) continue;

    const startOffset = textNode === range.startContainer ? Math.max(0, range.startOffset) : 0;
    const endOffset = textNode === range.endContainer ? Math.min(len, range.endOffset) : len;

    if (endOffset <= startOffset) continue;
    const sliceText = textNode.nodeValue?.slice(startOffset, endOffset) || '';
    if (!sliceText.trim()) continue;

    try {
      const subRange = document.createRange();
      subRange.setStart(textNode, startOffset);
      subRange.setEnd(textNode, endOffset);

      const mark = document.createElement('mark');
      mark.setAttribute(HIGHLIGHT_ATTR, '1');
      mark.className = 'vstep-user-highlight';
      subRange.surroundContents(mark);
      highlightedAny = true;
    } catch {
      // Skip any edge node that cannot be wrapped cleanly
    }
  }

  if (highlightedAny) {
    try {
      selection.removeAllRanges();
    } catch {
      // Ignore
    }
  }

  return highlightedAny;
}

export function ExamToolsBar({ inlineOnly = false }: { inlineOnly?: boolean }) {
  const pathname = usePathname();
  const [scaleIndex, setScaleIndex] = useState<number>(DEFAULT_SCALE_INDEX);
  const [isHighlightActive, setIsHighlightActive] = useState<boolean>(false);
  const isHighlightActiveRef = useRef(false);

  // Restore saved font scale on mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(FONT_SCALE_STORAGE_KEY);
      if (saved) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed > 0) {
          setScaleIndex(findClosestScaleIndex(parsed));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Apply font scale CSS custom property to <main id="vstep-main-content">
  const currentScale = FONT_SCALES[scaleIndex];
  const scalePercent = Math.round(currentScale * 100);

  useEffect(() => {
    const root = getMainContainer();
    if (!root) return;
    root.style.setProperty('--vstep-font-scale', String(currentScale));
    if (currentScale === 1) {
      root.removeAttribute('data-vstep-scaled');
    } else {
      root.setAttribute('data-vstep-scaled', 'true');
    }
  }, [currentScale]);

  const updateScaleIndex = useCallback((nextIndex: number) => {
    const clamped = Math.max(0, Math.min(FONT_SCALES.length - 1, nextIndex));
    setScaleIndex(clamped);
    try {
      window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(FONT_SCALES[clamped]));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleDecreaseFont = useCallback(() => {
    updateScaleIndex(scaleIndex - 1);
  }, [scaleIndex, updateScaleIndex]);

  const handleIncreaseFont = useCallback(() => {
    updateScaleIndex(scaleIndex + 1);
  }, [scaleIndex, updateScaleIndex]);

  const handleResetFont = useCallback(() => {
    updateScaleIndex(DEFAULT_SCALE_INDEX);
  }, [updateScaleIndex]);

  // Keep ref in sync & toggle data attribute on <main>
  useEffect(() => {
    isHighlightActiveRef.current = isHighlightActive;
    const root = getMainContainer();
    if (!root) return;
    if (isHighlightActive) {
      root.setAttribute('data-vstep-highlight-mode', 'true');
    } else {
      root.removeAttribute('data-vstep-highlight-mode');
    }
  }, [isHighlightActive]);

  // Auto-highlight whenever the user finishes selecting text while highlight mode is ON
  useEffect(() => {
    if (!isHighlightActive) return;

    const handlePointerFinish = () => {
      if (!isHighlightActiveRef.current) return;
      window.setTimeout(() => {
        if (!isHighlightActiveRef.current) return;
        highlightSelectionInMain();
      }, 15);
    };

    document.addEventListener('mouseup', handlePointerFinish);
    document.addEventListener('touchend', handlePointerFinish);
    return () => {
      document.removeEventListener('mouseup', handlePointerFinish);
      document.removeEventListener('touchend', handlePointerFinish);
    };
  }, [isHighlightActive]);

  // Clear old highlights whenever navigating to a different route
  useEffect(() => {
    clearAllHighlights();
  }, [pathname]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearAllHighlights();
      const root = getMainContainer();
      if (root) {
        root.removeAttribute('data-vstep-highlight-mode');
      }
    };
  }, []);

  const handleToggleHighlight = useCallback(() => {
    if (isHighlightActive) {
      // Turn OFF and wipe all yellow highlights (exact VSTEP exam behavior)
      clearAllHighlights();
      setIsHighlightActive(false);
    } else {
      // Turn ON and immediately highlight any text the user already selected
      setIsHighlightActive(true);
      highlightSelectionInMain();
    }
  }, [isHighlightActive]);

  const canDecrease = scaleIndex > 0;
  const canIncrease = scaleIndex < FONT_SCALES.length - 1;
  const isModifiedScale = scaleIndex !== DEFAULT_SCALE_INDEX;

  const renderButtons = (compact = false) => (
    <div
      className={`inline-flex items-center rounded-lg border border-amber-400/70 dark:border-amber-500/50 bg-muted/80 dark:bg-card/95 ${
        compact ? 'h-8 gap-0.5 px-1 shadow-md backdrop-blur' : 'h-8 sm:h-9 gap-0.5 px-1'
      }`}
      role="group"
      aria-label="Công cụ phòng thi: Cỡ chữ và Highlight"
    >
      {/* A- button */}
      <button
        type="button"
        onClick={handleDecreaseFont}
        onDoubleClick={handleResetFont}
        disabled={!canDecrease}
        title={`Giảm cỡ chữ (hiện tại ${scalePercent}% • Nhấp đúp để về 100%)`}
        aria-label="Giảm cỡ chữ"
        className={`flex items-center justify-center rounded-md font-extrabold leading-none transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
          compact ? 'h-6.5 px-1.5 text-[11px]' : 'h-7 px-2 text-xs'
        } ${
          isModifiedScale && currentScale < 1
            ? 'bg-primary text-primary-foreground'
            : 'text-foreground hover:bg-background/80'
        }`}
      >
        <span>A</span>
        <span className="text-[10px] font-black -mt-1.5 ml-0.5">−</span>
      </button>

      {/* A+ button */}
      <button
        type="button"
        onClick={handleIncreaseFont}
        onDoubleClick={handleResetFont}
        disabled={!canIncrease}
        title={`Tăng cỡ chữ (hiện tại ${scalePercent}% • Nhấp đúp để về 100%)`}
        aria-label="Tăng cỡ chữ"
        className={`flex items-center justify-center rounded-md font-extrabold leading-none transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
          compact ? 'h-6.5 px-1.5 text-[11px]' : 'h-7 px-2 text-xs'
        } ${
          isModifiedScale && currentScale > 1
            ? 'bg-primary text-primary-foreground'
            : 'text-foreground hover:bg-background/80'
        }`}
      >
        <span>A</span>
        <span className="text-[10px] font-black -mt-1.5 ml-0.5">+</span>
      </button>

      <span className="h-4 w-px bg-border mx-0.5" aria-hidden="true" />

      {/* Yellow Pencil Highlight button */}
      <button
        type="button"
        onMouseDown={(e) => {
          // Preserve currently selected text when clicking the pencil button
          e.preventDefault();
        }}
        onClick={handleToggleHighlight}
        aria-pressed={isHighlightActive}
        title={
          isHighlightActive
            ? 'Đang bật Highlight — Bấm lại để TẮT và xóa toàn bộ vùng vàng'
            : 'Bật bút Highlight màu vàng (bôi đen chữ để tô vàng)'
        }
        aria-label={isHighlightActive ? 'Tắt và xóa Highlight màu vàng' : 'Bật bút Highlight màu vàng'}
        className={`flex flex-col items-center justify-center rounded-md transition-all cursor-pointer ${
          compact ? 'h-6.5 w-7.5' : 'h-7 w-8'
        } ${
          isHighlightActive
            ? 'bg-yellow-300 text-slate-950 ring-1 ring-amber-500 shadow-xs dark:bg-yellow-400 dark:text-slate-950'
            : 'text-foreground hover:bg-background/80'
        }`}
      >
        <Pencil className="h-3.5 w-3.5 stroke-[2.2]" />
        <span
          className={`mt-0.5 h-[3px] w-4 rounded-full ${
            isHighlightActive ? 'bg-amber-700' : 'bg-yellow-400 dark:bg-yellow-300'
          }`}
          aria-hidden="true"
        />
      </button>
    </div>
  );

  if (inlineOnly) {
    return renderButtons(true);
  }

  return (
    <>
      {/* Desktop & Tablet (md+): inline right inside the bottom bar next to Mindmap & Theme */}
      <div className="hidden md:flex items-center shrink-0">
        {renderButtons(false)}
      </div>

      {/* Mobile (< md): compact pill docked neatly right above the bottom bar so it never overlaps the 4 centered skill tabs */}
      <div className="md:hidden absolute right-2 bottom-[calc(100%+4px)] z-20">
        {renderButtons(true)}
      </div>
    </>
  );
}
