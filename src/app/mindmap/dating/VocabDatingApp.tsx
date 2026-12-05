'use client';

import React, { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  FileText,
  GraduationCap,
  Heart,
  HeartPulse,
  Layers,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import type { MindmapItem, MindmapNode, MindmapTopic } from '@/app/mindmap/data';
import {
  SwipeDeckShell,
  type SwipeDeckActiveItem,
} from '@/app/dating/components/SwipeDeckShell';

export interface VocabCardItem {
  id: string;
  word: string;
  meaning: string;
  hubId: string;
  hubTitle: string;
  hubShortLabel: string;
  branchId: string;
  branchIndex: number;
  branchLabel: string;
  subtopicTitle?: string;
  exampleEn?: string;
  exampleVi?: string;
}

interface HubCatalogEntry {
  id: string;
  title: string;
  vietnameseTitle: string;
  shortLabel: string;
  icon: string;
  isLetters: boolean;
  branches: {
    id: string;
    index: number;
    title: string;
    viTitle: string;
    cards: VocabCardItem[];
  }[];
  totalCards: number;
}

type StudyScopeMode = 'all' | 'by-topic';

interface VocabDatingAppProps {
  rawHubs: { id: string; data: MindmapTopic }[];
  initialDate: string;
  initialHubParam?: string | null;
  initialBranchParam?: string | null;
}

const HUB_SHORT_LABELS: Record<string, string> = {
  work: 'Work',
  education: 'Education',
  health: 'Health',
  technology: 'Tech & AI',
  society: 'Society',
  letters: 'Task 1 Letters',
};

function getHubIcon(iconName: string, className = 'h-4 w-4 shrink-0') {
  switch (iconName) {
    case 'Briefcase':
      return <Briefcase className={className} />;
    case 'GraduationCap':
      return <GraduationCap className={className} />;
    case 'HeartPulse':
      return <HeartPulse className={className} />;
    case 'Laptop':
      return <Cpu className={className} />;
    case 'Users':
      return <Users className={className} />;
    case 'FileText':
      return <FileText className={className} />;
    default:
      return <BookOpen className={className} />;
  }
}

/** Deterministic FNV-1a 32-bit hash + Mulberry32 PRNG for date-seeded shuffling */
function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(list: T[], seedStr: string): T[] {
  const arr = [...list];
  const rand = mulberry32(hashSeed(seedStr));
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cleanSubtopicTitle(rawTitle: string): string {
  return rawTitle.includes('(') ? rawTitle.split('(')[0].trim() : rawTitle.trim();
}

/** Find the best matching real example sentence from the branch's subtopics */
function findExampleForWord(
  word: string,
  children: MindmapNode[]
): { subtopicTitle?: string; exampleEn?: string; exampleVi?: string } {
  const needle = word.toLowerCase().replace(/\.\.\./g, '').replace(/\[[^\]]+\]/g, '').trim();
  if (!needle) return {};

  // Helper to scan a subtopic's items & areSkeleton for an occurrence of needle
  const scanSubtopic = (sub: MindmapNode) => {
    const items = sub.items || [];
    for (const rawItem of items) {
      const text = typeof rawItem === 'string' ? rawItem : (rawItem as MindmapItem).text;
      const viText = typeof rawItem === 'string' ? undefined : (rawItem as MindmapItem).viText;
      if (text.toLowerCase().includes(needle)) {
        return {
          subtopicTitle: cleanSubtopicTitle(sub.title),
          exampleEn: text,
          exampleVi: viText,
        };
      }
    }
    if (sub.areSkeleton) {
      const pairs: [string, string][] = [
        [sub.areSkeleton.answer, sub.areSkeleton.answerVi],
        [sub.areSkeleton.reason, sub.areSkeleton.reasonVi],
        [sub.areSkeleton.example, sub.areSkeleton.exampleVi],
      ];
      for (const [en, vi] of pairs) {
        if (en && en.toLowerCase().includes(needle)) {
          return {
            subtopicTitle: cleanSubtopicTitle(sub.title),
            exampleEn: en,
            exampleVi: vi,
          };
        }
      }
    }
    return null;
  };

  // Pass 1: exact text match inside subtopic that lists this keyword
  const matchingKeywordSubs = children.filter((sub) =>
    (sub.keywords || []).some((k) => k.word.toLowerCase() === word.toLowerCase())
  );
  for (const sub of matchingKeywordSubs) {
    const found = scanSubtopic(sub);
    if (found) return found;
  }

  // Pass 2: exact text match across any subtopic in the branch
  for (const sub of children) {
    const found = scanSubtopic(sub);
    if (found) return found;
  }

  // Pass 3: fallback to first item or A-R-E of the subtopic that owns this keyword
  if (matchingKeywordSubs.length > 0) {
    const sub = matchingKeywordSubs[0];
    const firstItem = sub.items?.[0];
    if (firstItem) {
      const text = typeof firstItem === 'string' ? firstItem : firstItem.text;
      const viText = typeof firstItem === 'string' ? undefined : firstItem.viText;
      return {
        subtopicTitle: cleanSubtopicTitle(sub.title),
        exampleEn: text,
        exampleVi: viText,
      };
    }
    if (sub.areSkeleton) {
      return {
        subtopicTitle: cleanSubtopicTitle(sub.title),
        exampleEn: sub.areSkeleton.answer,
        exampleVi: sub.areSkeleton.answerVi,
      };
    }
  }

  return {};
}

function HighlightWordInSentence({ sentence, word }: { sentence: string; word: string }) {
  const cleanNeedle = word.replace(/\.\.\./g, '').replace(/\[[^\]]+\]/g, '').trim();
  if (!cleanNeedle || cleanNeedle.length < 2) {
    return <span>{sentence}</span>;
  }
  const lower = sentence.toLowerCase();
  const idx = lower.indexOf(cleanNeedle.toLowerCase());
  if (idx === -1) {
    return <span>{sentence}</span>;
  }
  const before = sentence.slice(0, idx);
  const match = sentence.slice(idx, idx + cleanNeedle.length);
  const after = sentence.slice(idx + cleanNeedle.length);
  return (
    <span>
      {before}
      <mark className="rounded-xs bg-pink-500/18 dark:bg-pink-400/25 px-1 py-0.2 font-extrabold text-pink-700 dark:text-pink-300">
        {match}
      </mark>
      {after}
    </span>
  );
}

export function VocabDatingApp({
  rawHubs,
  initialDate,
  initialHubParam,
  initialBranchParam,
}: VocabDatingAppProps) {
  const router = useRouter();

  // Build structured catalog from all 6 mindmap hubs
  const catalog: HubCatalogEntry[] = useMemo(() => {
    return rawHubs.map(({ id, data }) => {
      const rawBranches = [...(data.leftBranches || []), ...(data.rightBranches || [])];
      const hubShortLabel = HUB_SHORT_LABELS[id] || data.title;
      const branches = rawBranches.map((br, idx) => {
        const keywords = br.keywords || [];
        const children = br.children || [];
        const branchLabel = br.viTitle || br.title;
        const cards: VocabCardItem[] = keywords.map((kw, kIdx) => {
          const ex = findExampleForWord(kw.word, children);
          return {
            id: `${id}::${br.id}::${kIdx}::${kw.word.toLowerCase()}`,
            word: kw.word,
            meaning: kw.meaning,
            hubId: id,
            hubTitle: data.vietnameseTitle || data.title,
            hubShortLabel,
            branchId: br.id,
            branchIndex: idx + 1,
            branchLabel,
            ...ex,
          };
        });
        return {
          id: br.id,
          index: idx + 1,
          title: br.title,
          viTitle: branchLabel,
          cards,
        };
      });

      const totalCards = branches.reduce((acc, b) => acc + b.cards.length, 0);
      return {
        id,
        title: data.title,
        vietnameseTitle: data.vietnameseTitle,
        shortLabel: hubShortLabel,
        icon: data.icon,
        isLetters: id === 'letters',
        branches,
        totalCards,
      };
    });
  }, [rawHubs]);

  // Pre-compute initial branch selection if navigated from a specific branch on /mindmap
  const initialSelectedBranches = useMemo(() => {
    const map: Record<string, boolean> = {};
    if (initialBranchParam) {
      for (const hub of catalog) {
        if (hub.branches.some((b) => b.id === initialBranchParam)) {
          map[initialBranchParam] = true;
          return map;
        }
      }
    }
    if (initialHubParam) {
      const targetHub = catalog.find((h) => h.id === initialHubParam);
      if (targetHub) {
        for (const b of targetHub.branches) {
          map[b.id] = true;
        }
        return map;
      }
    }
    // Default fallback when user switches to 'by-topic' without URL hint: select first hub (work)
    const firstHub = catalog[0];
    if (firstHub) {
      for (const b of firstHub.branches) {
        map[b.id] = true;
      }
    }
    return map;
  }, [catalog, initialBranchParam, initialHubParam]);

  const hasInitialTopicFilter = useMemo(() => {
    if (initialBranchParam) {
      return catalog.some((h) => h.branches.some((b) => b.id === initialBranchParam));
    }
    if (initialHubParam) {
      return catalog.some((h) => h.id === initialHubParam);
    }
    return false;
  }, [catalog, initialBranchParam, initialHubParam]);

  // Open straight into the swipe/flip deck so shared links (/mindmap/dating) work immediately!
  const [stage, setStage] = useState<'setup' | 'deck'>('deck');
  const [scopeMode, setScopeMode] = useState<StudyScopeMode>(() =>
    hasInitialTopicFilter ? 'by-topic' : 'all'
  );
  const [includeLettersInAll, setIncludeLettersInAll] = useState<boolean>(false);
  const [selectedBranches, setSelectedBranches] = useState<Record<string, boolean>>(
    initialSelectedBranches
  );
  const [expandedHubIds, setExpandedHubIds] = useState<Record<string, boolean>>(() => {
    if (initialHubParam) return { [initialHubParam]: true };
    return {};
  });
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [sessionCounter, setSessionCounter] = useState<number>(0);

  // Counts for Setup Gate summary
  const allThematicUniqueCount = useMemo(() => {
    const seen = new Set<string>();
    for (const hub of catalog) {
      if (hub.isLetters) continue;
      for (const b of hub.branches) {
        for (const c of b.cards) seen.add(c.word.toLowerCase());
      }
    }
    return seen.size;
  }, [catalog]);

  const lettersCount = useMemo(
    () => catalog.find((h) => h.isLetters)?.totalCards || 0,
    [catalog]
  );

  // Compute deduplicated pool matching current scopeMode & selectedBranches
  const scopedPool = useMemo(() => {
    if (!scopeMode) return [];
    const pool: VocabCardItem[] = [];
    const seenWords = new Set<string>();

    for (const hub of catalog) {
      if (scopeMode === 'all') {
        if (hub.isLetters && !includeLettersInAll) continue;
        for (const b of hub.branches) {
          for (const c of b.cards) {
            const key = c.word.toLowerCase();
            if (seenWords.has(key)) continue;
            seenWords.add(key);
            pool.push(c);
          }
        }
      } else {
        for (const b of hub.branches) {
          if (!selectedBranches[b.id]) continue;
          for (const c of b.cards) {
            const key = c.word.toLowerCase();
            if (seenWords.has(key)) continue;
            seenWords.add(key);
            pool.push(c);
          }
        }
      }
    }
    return pool;
  }, [catalog, includeLettersInAll, scopeMode, selectedBranches]);

  const scopeSignature = useMemo(() => {
    if (scopeMode === 'all') {
      return `all:${includeLettersInAll ? 'with-letters' : 'thematic'}`;
    }
    const activeIds = Object.entries(selectedBranches)
      .filter(([, checked]) => checked)
      .map(([id]) => id)
      .sort();
    return `topic:${activeIds.join(',')}`;
  }, [includeLettersInAll, scopeMode, selectedBranches]);

  // Deterministic date-seeded deck (always uses today's date or URL ?date param)
  const deckItems = useMemo(() => {
    if (scopedPool.length === 0) return [];
    const fullSeed = `${initialDate}|${scopeSignature}`;
    return seededShuffle(scopedPool, fullSeed);
  }, [initialDate, scopeSignature, scopedPool]);

  const toggleHubSelection = (hub: HubCatalogEntry) => {
    setSelectedBranches((prev) => {
      const allChecked = hub.branches.every((b) => Boolean(prev[b.id]));
      const next = { ...prev };
      for (const b of hub.branches) {
        next[b.id] = !allChecked;
      }
      return next;
    });
  };

  const toggleBranchSelection = (branchId: string) => {
    setSelectedBranches((prev) => ({
      ...prev,
      [branchId]: !prev[branchId],
    }));
  };

  const toggleExpandHub = (hubId: string) => {
    setExpandedHubIds((prev) => ({
      ...prev,
      [hubId]: !prev[hubId],
    }));
  };

  const handleStartSession = () => {
    if (deckItems.length === 0) return;
    setIsFlipped(false);
    setSessionCounter((c) => c + 1);
    try {
      const url = new URL(window.location.href);
      if (scopeMode === 'all') {
        url.searchParams.delete('hub');
        url.searchParams.delete('branch');
      } else {
        const activeBranchIds = Object.entries(selectedBranches)
          .filter(([, checked]) => checked)
          .map(([id]) => id);
        if (activeBranchIds.length === 1) {
          const ownerHub = catalog.find((h) =>
            h.branches.some((b) => b.id === activeBranchIds[0])
          );
          if (ownerHub) url.searchParams.set('hub', ownerHub.id);
          url.searchParams.set('branch', activeBranchIds[0]);
        } else {
          url.searchParams.delete('branch');
          const activeHubs = catalog.filter((h) =>
            h.branches.some((b) => Boolean(selectedBranches[b.id]))
          );
          if (activeHubs.length === 1) {
            url.searchParams.set('hub', activeHubs[0].id);
          } else {
            url.searchParams.delete('hub');
          }
        }
      }
      window.history.replaceState(null, '', url.pathname + url.search);
    } catch {
      // Ignore
    }
    setStage('deck');
  };

  const handleBackToMindmap = useCallback(() => {
    router.push('/mindmap');
  }, [router]);

  const handleCardFlip = useCallback(() => {
    setIsFlipped((prev) => !prev);
  }, []);

  const handleCardChange = useCallback((_active: SwipeDeckActiveItem<VocabCardItem> | null) => {
    setIsFlipped(false);
  }, []);

  // Preserve the deterministic seeded order inside SwipeDeckShell (initial + restart)
  const keepSeededOrder = useCallback((items: VocabCardItem[]) => items, []);

  // =========================================================================
  // STAGE 1: SETUP GATE (Compact, Start CTA right at the top!)
  // =========================================================================
  if (stage === 'setup') {
    const effectiveDeckCount = deckItems.length;

    return (
      <div className="fixed inset-x-0 top-0 bottom-12 z-40 flex flex-col bg-background text-foreground overflow-hidden overscroll-none animate-fade-in">
        {/* Subtle ambient backdrop matching /dating */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(236,72,153,0.08),transparent_55%),radial-gradient(circle_at_50%_100%,rgba(2,132,199,0.07),transparent_55%)] dark:bg-[radial-gradient(circle_at_50%_0%,rgba(236,72,153,0.14),transparent_55%),radial-gradient(circle_at_50%_100%,rgba(14,165,233,0.12),transparent_55%)]" />

        {/* Top Bar */}
        <header className="relative z-10 shrink-0 border-b border-border/80 bg-card/85 backdrop-blur-md px-3 sm:px-5 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))]">
          <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="btn-dating-pink grid h-8 w-8 shrink-0 place-items-center rounded-xl">
                <Heart className="h-4 w-4 fill-white text-white" />
              </span>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-black tracking-tight text-foreground truncate">
                  Thẻ Lật Từ Vựng · Dating
                </h1>
                <p className="text-[11px] text-muted-foreground truncate">
                  Quẹt kiểu Anki &amp; lật 3D xem nghĩa + câu ví dụ Mindmap
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setStage('deck')}
                disabled={effectiveDeckCount === 0}
                className="btn-metallic-silver inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[11px] font-bold transition active:scale-95 cursor-pointer disabled:opacity-45"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Quay lại thẻ</span>
              </button>
              <Link
                href="/mindmap"
                className="hidden sm:inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-border bg-background px-3 text-[11px] font-bold text-muted-foreground hover:text-foreground hover:bg-muted transition"
              >
                <span>Mindmap</span>
              </Link>
            </div>
          </div>
        </header>

        {/* Scrollable Setup Content */}
        <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-5 py-3.5 sm:py-5">
          <div className="mx-auto w-full max-w-2xl space-y-3.5 pb-6">
            {/* STEP 1: Ask User "Ôn tổng hợp hết" vs "Ôn theo chủ đề" + Inline Top Start CTA */}
            <section className="rounded-2xl border border-border bg-card p-3.5 sm:p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wide text-[#245b86] dark:text-sky-300 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-pink-500" />
                  1. Bạn muốn ôn tập theo kiểu nào?
                </h2>

                <button
                  type="button"
                  onClick={handleStartSession}
                  disabled={effectiveDeckCount === 0}
                  className="btn-dating-pink inline-flex h-8.5 sm:h-9 shrink-0 items-center gap-1.5 rounded-full px-4 sm:px-5 text-xs font-black transition hover:brightness-110 active:scale-95 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Heart className="h-3.5 w-3.5 fill-white text-white" />
                  <span>
                    Bắt đầu{effectiveDeckCount > 0 ? ` (${effectiveDeckCount} thẻ)` : ''}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setScopeMode('all')}
                  className={`group flex items-start gap-3 rounded-xl border-2 p-3 sm:p-3.5 text-left transition cursor-pointer active:scale-[0.99] ${
                    scopeMode === 'all'
                      ? 'border-pink-500 bg-pink-50/70 dark:bg-pink-950/30 shadow-xs'
                      : 'border-border bg-background/60 hover:border-pink-400/60 hover:bg-muted/40'
                  }`}
                >
                  <span
                    className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl transition ${
                      scopeMode === 'all'
                        ? 'btn-dating-pink text-white'
                        : 'bg-muted text-muted-foreground group-hover:text-foreground'
                    }`}
                  >
                    <Layers className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-sm font-black text-foreground">
                        Ôn tổng hợp hết
                      </span>
                      {scopeMode === 'all' && (
                        <Check className="h-4 w-4 shrink-0 text-pink-600 dark:text-pink-400" />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-muted-foreground leading-snug">
                      Trộn đều toàn bộ 5 Topic Hubs ({allThematicUniqueCount} từ B2 không trùng).
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setScopeMode('by-topic')}
                  className={`group flex items-start gap-3 rounded-xl border-2 p-3 sm:p-3.5 text-left transition cursor-pointer active:scale-[0.99] ${
                    scopeMode === 'by-topic'
                      ? 'border-[#245b86] dark:border-sky-500 bg-sky-50/70 dark:bg-sky-950/35 shadow-xs'
                      : 'border-border bg-background/60 hover:border-sky-400/60 hover:bg-muted/40'
                  }`}
                >
                  <span
                    className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl transition ${
                      scopeMode === 'by-topic'
                        ? 'bg-[#245b86] dark:bg-sky-500 text-white'
                        : 'bg-muted text-muted-foreground group-hover:text-foreground'
                    }`}
                  >
                    <BookOpen className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-sm font-black text-foreground">
                        Ôn theo chủ đề
                      </span>
                      {scopeMode === 'by-topic' && (
                        <Check className="h-4 w-4 shrink-0 text-[#245b86] dark:text-sky-400" />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-muted-foreground leading-snug">
                      Chọn 1 hoặc nhiều Topic Hub / Nhánh cụ thể để ôn sâu.
                    </p>
                  </div>
                </button>
              </div>

              {/* Extra toggle when "Ôn tổng hợp hết" is chosen */}
              {scopeMode === 'all' && lettersCount > 0 && (
                <label className="mt-1 flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-muted/40 px-3 py-2 text-xs cursor-pointer hover:bg-muted/70 transition">
                  <span className="flex items-center gap-2 font-semibold text-foreground">
                    <FileText className="h-3.5 w-3.5 text-[#245b86] dark:text-sky-400 shrink-0" />
                    <span>Gồm thêm cụm câu Writing Task 1 Letters (+{lettersCount} cụm)</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={includeLettersInAll}
                    onChange={(e) => setIncludeLettersInAll(e.target.checked)}
                    className="h-4 w-4 accent-pink-500 cursor-pointer"
                  />
                </label>
              )}
            </section>

            {/* STEP 2: Topic Hub & Branch Selector (unfolds when "Ôn theo chủ đề" is selected) */}
            {scopeMode === 'by-topic' && (
              <section className="rounded-2xl border border-border bg-card p-3.5 sm:p-4 shadow-xs space-y-2.5 animate-fade-in">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wide text-[#245b86] dark:text-sky-300">
                    2. Chọn Topic Hub hoặc Nhánh muốn ôn
                  </h2>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        const next: Record<string, boolean> = {};
                        for (const h of catalog) {
                          if (h.isLetters) continue;
                          for (const b of h.branches) next[b.id] = true;
                        }
                        setSelectedBranches(next);
                      }}
                      className="rounded-md border border-border bg-background px-2 py-0.5 font-bold text-foreground hover:bg-muted cursor-pointer"
                    >
                      Chọn 5 Hub
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedBranches({})}
                      className="rounded-md border border-border bg-background px-2 py-0.5 font-semibold text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                    >
                      Bỏ chọn hết
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {catalog.map((hub) => {
                    const checkedBranches = hub.branches.filter((b) =>
                      Boolean(selectedBranches[b.id])
                    );
                    const allChecked =
                      hub.branches.length > 0 && checkedBranches.length === hub.branches.length;
                    const someChecked = checkedBranches.length > 0 && !allChecked;
                    const isExpanded = Boolean(expandedHubIds[hub.id]);
                    const selectedWordCount = checkedBranches.reduce(
                      (acc, b) => acc + b.cards.length,
                      0
                    );

                    return (
                      <div
                        key={hub.id}
                        className={`rounded-xl border transition overflow-hidden ${
                          allChecked || someChecked
                            ? 'border-[#245b86]/60 dark:border-sky-500/60 bg-sky-50/35 dark:bg-sky-950/20'
                            : 'border-border/90 bg-background/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5 min-h-[46px]">
                          <button
                            type="button"
                            onClick={() => toggleHubSelection(hub)}
                            className="flex flex-1 items-center gap-2.5 text-left min-w-0 cursor-pointer"
                          >
                            <span
                              className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${
                                allChecked
                                  ? 'border-[#245b86] bg-[#245b86] dark:border-sky-500 dark:bg-sky-500 text-white'
                                  : someChecked
                                    ? 'border-[#245b86] bg-[#245b86]/20 dark:border-sky-400 text-[#245b86] dark:text-sky-300'
                                    : 'border-slate-300 dark:border-slate-600 bg-card'
                              }`}
                            >
                              {allChecked ? (
                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                              ) : someChecked ? (
                                <span className="h-1.5 w-2.5 rounded-xs bg-current" />
                              ) : null}
                            </span>

                            <span className="text-[#245b86] dark:text-sky-400 shrink-0">
                              {getHubIcon(hub.icon)}
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline gap-1.5 flex-wrap">
                                <span className="text-xs sm:text-[13px] font-bold text-foreground truncate">
                                  {hub.shortLabel}
                                </span>
                                <span className="text-[11px] text-muted-foreground truncate hidden sm:inline">
                                  · {hub.vietnameseTitle}
                                </span>
                              </div>
                              <div className="text-[10.5px] text-muted-foreground">
                                {selectedWordCount > 0
                                  ? `Đã chọn ${selectedWordCount}/${hub.totalCards} từ`
                                  : `${hub.totalCards} từ · ${hub.branches.length} nhánh`}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleExpandHub(hub.id)}
                            aria-label={`Mở danh sách nhánh của ${hub.shortLabel}`}
                            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-border/80 bg-card px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
                          >
                            <span className="hidden xs:inline sm:inline">Nhánh</span>
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="border-t border-border/70 bg-card/80 px-3 py-2 space-y-1.5">
                            {hub.branches.map((branch) => {
                              const checked = Boolean(selectedBranches[branch.id]);
                              return (
                                <label
                                  key={branch.id}
                                  className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs cursor-pointer transition ${
                                    checked
                                      ? 'bg-[#245b86]/10 dark:bg-sky-500/15 text-foreground'
                                      : 'hover:bg-muted/60 text-muted-foreground'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleBranchSelection(branch.id)}
                                      className="h-4 w-4 shrink-0 accent-[#245b86] dark:accent-sky-400 cursor-pointer"
                                    />
                                    <span className="font-semibold text-foreground leading-snug">
                                      Phần {branch.index}: {branch.viTitle}
                                    </span>
                                  </span>
                                  <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums text-muted-foreground">
                                    {branch.cards.length} từ
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STAGE 2: 3D FLIP + DATING SWIPE DECK (Reusing SwipeDeckShell!)
  // =========================================================================
  return (
    <SwipeDeckShell
      key={`${initialDate}|${scopeSignature}|${sessionCounter}`}
      items={deckItems}
      onExit={handleBackToMindmap}
      initialOrderFn={keepSeededOrder}
      onCardTap={handleCardFlip}
      onSpaceKey={handleCardFlip}
      onCardChange={handleCardChange}
      showExamToolsInFullscreen={false}
      cardMaxWidthClass="max-w-xl"
      scrollableCardBody={false}
      labels={{
        deckName: 'Từ vựng',
        rightStamp: 'ĐÃ THUỘC',
        leftStamp: 'CHƯA THUỘC',
        rightButton: 'Đã thuộc',
        leftButton: 'Chưa thuộc',
        rightTitle: 'Đã thuộc từ này (→)',
        leftTitle: 'Chưa thuộc — Ôn lại sau',
        cooldownItemUnit: 'từ',
        completedTitle: 'Hoàn thành bộ từ vựng hôm nay!',
        completedItemUnit: 'từ',
        completedExitText: 'Về Mindmap',
        exitAriaLabel: 'Thoát về trang Mindmap',
      }}
      topRightExtra={({ swipePhase }) => (
        <button
          type="button"
          onClick={() => {
            setIsFlipped(false);
            setStage('setup');
          }}
          disabled={swipePhase !== 'idle'}
          title="Đổi chủ đề ôn tập"
          aria-label="Đổi chủ đề ôn tập"
          className="flex h-7.5 items-center gap-1 rounded-full border border-border/80 bg-card/90 backdrop-blur-md px-2 sm:px-2.5 text-[11px] font-bold text-foreground hover:bg-muted shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-50"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#245b86] dark:text-sky-400" />
          <span className="hidden sm:inline">Chủ đề</span>
        </button>
      )}
      renderCard={({ active }) => {
        const card = active.item;
        const frontPrimary = card.word;
        const backPrimary = card.meaning;
        const frontLabel = 'Mặt trước · English';
        const backLabel = 'Nghĩa tiếng Việt';

        return (
          <div
            className="relative h-full w-full"
            style={{ perspective: '1200px' }}
          >
            <div
              className="relative h-full w-full"
              style={{
                transformStyle: 'preserve-3d',
                transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                transition: 'transform 0.46s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {/* ==================== FRONT FACE ==================== */}
              <div
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  pointerEvents: isFlipped ? 'none' : 'auto',
                }}
                className="absolute inset-0 flex flex-col justify-between p-4 sm:p-6 bg-card"
              >
                {/* Top Badges */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="inline-flex items-center rounded-full bg-[#245b86]/12 dark:bg-sky-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-[#245b86] dark:text-sky-300">
                      {card.hubShortLabel}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-semibold text-muted-foreground">
                      Phần {card.branchIndex}
                    </span>
                    {active.isReview && (
                      <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-700 dark:text-amber-300">
                        Ôn lại ×{active.lapses}
                      </span>
                    )}
                  </div>

                  <span className="shrink-0 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                    {frontLabel}
                  </span>
                </div>

                {/* Centered Term */}
                <div className="flex flex-1 flex-col items-center justify-center text-center px-2 py-4 space-y-3">
                  <div
                    className={`font-black tracking-tight text-foreground leading-tight break-words text-balance ${
                      frontPrimary.length > 36
                        ? 'text-xl sm:text-3xl'
                        : frontPrimary.length > 20
                          ? 'text-2xl sm:text-4xl'
                          : 'text-3xl sm:text-5xl'
                    }`}
                  >
                    {frontPrimary}
                  </div>

                  {card.subtopicTitle && (
                    <p className="text-xs sm:text-[13px] font-medium text-muted-foreground max-w-md line-clamp-2">
                      {card.subtopicTitle}
                    </p>
                  )}
                </div>

                {/* Bottom Flip Hint */}
                <div className="flex items-center justify-center pt-2 border-t border-border/60">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-muted/70 px-3 py-1 text-[11px] font-bold text-muted-foreground">
                    <RotateCw className="h-3.5 w-3.5 text-pink-500" />
                    <span>Chạm thẻ hoặc nhấn Space để lật xem nghĩa</span>
                  </span>
                </div>
              </div>

              {/* ==================== BACK FACE ==================== */}
              <div
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                  pointerEvents: isFlipped ? 'auto' : 'none',
                }}
                className="absolute inset-0 flex flex-col justify-between p-4 sm:p-6 bg-card"
              >
                {/* Top Summary Strip */}
                <div className="shrink-0 flex items-center justify-between gap-2 pb-2.5 border-b border-border/70">
                  <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs sm:text-sm font-black text-foreground truncate">
                      {card.word}
                    </span>
                    <span className="rounded-full bg-[#245b86]/12 dark:bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-[#245b86] dark:text-sky-300 shrink-0">
                      {card.hubShortLabel}
                    </span>
                  </div>
                  <span className="shrink-0 text-[10.5px] font-bold uppercase tracking-wider text-pink-600 dark:text-pink-400">
                    {backLabel}
                  </span>
                </div>

                {/* Scrollable Meaning + Real Mindmap Example */}
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-3 sm:py-4 space-y-3.5 flex flex-col justify-center">
                  <div className="text-center space-y-1 px-1">
                    <div
                      className={`font-black tracking-tight text-[#245b86] dark:text-sky-300 leading-snug break-words text-balance ${
                        backPrimary.length > 42
                          ? 'text-lg sm:text-2xl'
                          : 'text-xl sm:text-3xl'
                      }`}
                    >
                      {backPrimary}
                    </div>
                    {card.subtopicTitle && (
                      <p className="text-[11px] font-semibold text-muted-foreground">
                        Chủ đề: {card.subtopicTitle}
                      </p>
                    )}
                  </div>

                  {card.exampleEn && (
                    <div className="rounded-xl border border-border/85 bg-muted/40 dark:bg-slate-950/60 p-3 sm:p-3.5 space-y-1.5 text-left">
                      <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        Ví dụ thực tế trong Mindmap
                      </div>
                      <p className="text-xs sm:text-[13.5px] font-semibold text-foreground leading-relaxed">
                        <HighlightWordInSentence sentence={card.exampleEn} word={card.word} />
                      </p>
                      {card.exampleVi && (
                        <p className="text-[11.5px] sm:text-xs text-muted-foreground leading-relaxed">
                          ➔ {card.exampleVi}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom Flip-Back Hint */}
                <div className="shrink-0 flex items-center justify-center pt-2 border-t border-border/60">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                    <RotateCw className="h-3 w-3" />
                    <span>Chạm lại để úp thẻ · Quẹt trái/phải để đánh giá</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      }}
    />
  );
}

