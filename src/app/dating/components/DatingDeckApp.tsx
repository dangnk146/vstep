'use client';

import React, { useCallback, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lightbulb } from 'lucide-react';
import type { ExamPrompt } from '@/utils/examPrompts';
import type { ExamHint } from '@/types/examHint';
import { fetchExamHintById } from '@/lib/examApi';
import type { PartFilter, SkillFilter } from '@/app/prompts/types';
import { ExamHintDrawer } from '@/components/ExamHintDrawer';
import { useHintOpen } from '@/hooks/useHintOpen';
import { DatingPromptContent } from './DatingPromptContent';
import {
  SwipeDeckShell,
  cryptoShuffleItems,
  type SwipeDeckActiveItem,
  type SwipePhase,
} from './SwipeDeckShell';

interface DatingDeckAppProps {
  prompts: ExamPrompt[];
  backHref: string;
  filterSummary: {
    school: string;
    batch: string;
    skill: SkillFilter;
    part: PartFilter;
    search: string;
  };
}

let lastFirstPromptId: string | null = null;

function orderPromptsRandomly(list: ExamPrompt[], avoidFirstId?: string | null): ExamPrompt[] {
  const shuffled = cryptoShuffleItems(list, avoidFirstId ?? lastFirstPromptId);
  if (shuffled.length > 0) {
    lastFirstPromptId = shuffled[0].id;
  }
  return shuffled;
}

export function DatingDeckApp({ prompts, backHref }: DatingDeckAppProps) {
  const router = useRouter();
  const [isHintOpen, setIsHintOpen] = useHintOpen();
  const [loadedHints, setLoadedHints] = useState<Record<string, ExamHint | null>>({});
  const inFlightHintIdsRef = useRef<Set<string>>(new Set());

  const ensureHintLoaded = useCallback((prompt: ExamPrompt | null | undefined) => {
    if (!prompt || prompt.hint || !prompt.hasHint) return;
    if (inFlightHintIdsRef.current.has(prompt.id)) return;
    inFlightHintIdsRef.current.add(prompt.id);
    fetchExamHintById(prompt.id).then((hint) => {
      setLoadedHints((prev) => ({ ...prev, [prompt.id]: hint }));
    });
  }, []);

  const getEffectiveHint = (prompt: ExamPrompt): ExamHint | undefined =>
    prompt.hint ?? loadedHints[prompt.id] ?? undefined;

  const handleExit = useCallback(() => {
    router.push(backHref);
  }, [backHref, router]);

  const handleExtraKeyDown = useCallback(
    (
      e: KeyboardEvent,
      active: SwipeDeckActiveItem<ExamPrompt> | null,
      swipePhase: SwipePhase
    ): boolean => {
      if (e.key === 'Escape' && isHintOpen) {
        setIsHintOpen(false);
        return true;
      }
      if (e.key === 'h' || e.key === 'H') {
        if (active && swipePhase === 'idle') {
          e.preventDefault();
          setIsHintOpen((prev) => !prev);
        }
        return true;
      }
      return false;
    },
    [isHintOpen, setIsHintOpen]
  );

  return (
    <SwipeDeckShell
      items={prompts}
      onExit={handleExit}
      initialOrderFn={orderPromptsRandomly}
      onExtraKeyDown={handleExtraKeyDown}
      labels={{
        deckName: 'Dating',
        rightStamp: 'ĐÃ HIỂU',
        leftStamp: 'CHƯA HIỂU',
        rightButton: 'Đã hiểu',
        leftButton: 'Chưa hiểu',
        rightTitle: 'Đã hiểu đề này (→)',
        leftTitle: 'Chưa hiểu — Ôn lại sau',
        cooldownItemUnit: 'đề',
        completedTitle: 'Hoàn thành toàn bộ bộ đề!',
        completedItemUnit: 'đề',
        completedExitText: 'Về Ngân hàng đề',
        exitAriaLabel: 'Thoát về Ngân hàng đề',
      }}
      topLeftExtra={({ active, swipePhase }) =>
        active ? (
          <button
            type="button"
            onClick={() => setIsHintOpen((prev) => !prev)}
            disabled={swipePhase !== 'idle'}
            title={isHintOpen ? 'Đóng gợi ý (H)' : 'Xem gợi ý VSTEP B2 (H)'}
            aria-label="Bật tắt gợi ý VSTEP B2"
            className={`flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold backdrop-blur-md shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-60 ${
              isHintOpen
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border/80 bg-card/90 text-foreground hover:bg-muted'
            }`}
          >
            <Lightbulb
              className={`h-3.5 w-3.5 shrink-0 ${
                isHintOpen
                  ? 'text-white'
                  : active.item.hint || active.item.hasHint
                    ? 'text-primary'
                    : 'text-muted-foreground'
              }`}
            />
            <span>Gợi ý</span>
            {(active.item.hint || active.item.hasHint) && !isHintOpen && (
              <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
            )}
          </button>
        ) : null
      }
      renderCard={({ active }) => {
        if (isHintOpen) ensureHintLoaded(active.item);
        return (
          <>
            <DatingPromptContent
              prompt={active.item}
              reviewCount={active.isReview ? active.lapses : 0}
            />

            {/* Mobile (< md): smoothly unfolding inline hint dropdown at the end of the prompt */}
            <div className={`md:hidden ${isHintOpen ? 'mt-4 pt-1' : ''}`}>
              <ExamHintDrawer
                mode="inline"
                isOpen={isHintOpen}
                onClose={() => setIsHintOpen(false)}
                items={[
                  {
                    id: active.item.id,
                    title: active.item.title,
                    hint: getEffectiveHint(active.item),
                  },
                ]}
              />
            </div>
          </>
        );
      }}
      sidePane={({ active }) => {
        if (isHintOpen && active) ensureHintLoaded(active.item);
        return (
          <ExamHintDrawer
            mode="desktop"
            desktopLayout="flex-pane"
            isOpen={isHintOpen && Boolean(active)}
            onClose={() => setIsHintOpen(false)}
            items={
              active
                ? [
                    {
                      id: active.item.id,
                      title: active.item.title,
                      hint: getEffectiveHint(active.item),
                    },
                  ]
                : []
            }
          />
        );
      }}
    />
  );
}
