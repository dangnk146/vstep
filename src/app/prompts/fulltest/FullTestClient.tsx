'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Dices,
  FileDown,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type { ExamPrompt } from '@/utils/examPrompts';
import {
  getExamApiSettingsSnapshot,
  getServerExamApiSettingsSnapshot,
  parseBatchList,
  parseExamApiSettingsSnapshot,
  parseSchoolList,
  saveExamApiSettings,
  serializeFilterList,
  subscribeToExamApiSettings,
} from '@/lib/examApi';
import { SCHOOL_DISPLAY_NAMES } from '../types';
import { downloadMarkdownFile } from '../utils';
import { PromptHeader } from '../components/PromptHeader';
import { MultiTagSelect, type MultiTagSelectOption } from '../components/PromptSidebar';
import {
  buildFullTestSets,
  findFullTestByParam,
  generateFullTestMarkdown,
  groupFullTestsByDate,
  matchesFullTestSearch,
  type FullTestSet,
} from './fullTestUtils';
import { FullTestDetail } from './components/FullTestDetail';

interface FullTestClientProps {
  initialPrompts: ExamPrompt[];
  availableSchools: string[];
  availableBatches: string[];
  isActive?: boolean;
  onSwitchMode?: (mode: 'single' | 'fulltest') => void;
}

const INITIAL_VISIBLE_TESTS = 20;

export function FullTestClient({
  initialPrompts,
  availableSchools,
  availableBatches,
  isActive = true,
  onSwitchMode,
}: FullTestClientProps) {
  // Global settings (for the yellow "Đồng bộ toàn web" configuration card)
  const settingsSnapshot = useSyncExternalStore(
    subscribeToExamApiSettings,
    getExamApiSettingsSnapshot,
    getServerExamApiSettingsSnapshot,
  );
  const settings = parseExamApiSettingsSnapshot(settingsSnapshot);
  const globalSchools = useMemo(() => parseSchoolList(settings.school), [settings.school]);
  const globalBatches = useMemo(() => parseBatchList(settings.batch), [settings.batch]);
  const hasGlobalScope = globalSchools.length > 0 || globalBatches.length > 0;

  // Local browse-only filters (NEVER overwrite global localStorage settings)
  const [schoolFilter, setSchoolFilter] = useState<string>('all');
  const [batchFilter, setBatchFilter] = useState<string>('all');
  const [onlyNew, setOnlyNew] = useState(false);
  const [search, setSearch] = useState('');
  const [showAllTests, setShowAllTests] = useState(false);

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [notFoundSlug, setNotFoundSlug] = useState<string | null>(null);
  const [mobileSheet, setMobileSheet] = useState<'none' | 'filters' | 'list'>('none');
  const hasInitializedRef = useRef(false);
  const detailSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (mobileSheet === 'none') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSheet('none');
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileSheet]);
  const randomDrawnRef = useRef<{ scopeKey: string; seenSlugs: Set<string> }>({
    scopeKey: '',
    seenSlugs: new Set(),
  });

  const allFullTests = useMemo(() => buildFullTestSets(initialPrompts), [initialPrompts]);

  // Initial URL ?test= sync (only when landing on /prompts/fulltest)
  useEffect(() => {
    if (allFullTests.length === 0 || hasInitializedRef.current) return;
    hasInitializedRef.current = true;

    if (!window.location.pathname.startsWith('/prompts/fulltest')) return;

    const params = new URLSearchParams(window.location.search);
    const urlTest = params.get('test');

    if (urlTest) {
      const matched = findFullTestByParam(allFullTests, urlTest);
      if (matched) {
        setSelectedSlug(matched.slug);
        setNotFoundSlug(null);
        if (urlTest !== matched.slug) {
          window.history.replaceState(
            null,
            '',
            `/prompts/fulltest?test=${encodeURIComponent(matched.slug)}`,
          );
        }
        return;
      } else {
        setNotFoundSlug(urlTest);
      }
    }
  }, [allFullTests]);

  // Listen to browser back/forward
  useEffect(() => {
    const handlePopState = () => {
      if (!window.location.pathname.startsWith('/prompts/fulltest')) return;
      const params = new URLSearchParams(window.location.search);
      const urlTest = params.get('test');
      if (!urlTest) return;
      const matched = findFullTestByParam(allFullTests, urlTest);
      if (matched) {
        setSelectedSlug(matched.slug);
        setNotFoundSlug(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [allFullTests]);

  // Counts per school (respecting current batchFilter) and per batch (respecting current schoolFilter)
  const schoolCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const set of allFullTests) {
      if (batchFilter !== 'all' && set.batch !== batchFilter) continue;
      map.set(set.school, (map.get(set.school) ?? 0) + 1);
    }
    return map;
  }, [allFullTests, batchFilter]);

  const batchCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const set of allFullTests) {
      if (schoolFilter !== 'all' && set.school !== schoolFilter) continue;
      if (!set.batch) continue;
      map.set(set.batch, (map.get(set.batch) ?? 0) + 1);
    }
    return map;
  }, [allFullTests, schoolFilter]);

  // Schools and batches that actually have at least 1 Full Test
  const fullTestSchools = useMemo(() => {
    const present = new Set(allFullTests.map((s) => s.school));
    return availableSchools.filter((s) => present.has(s));
  }, [allFullTests, availableSchools]);

  const fullTestBatches = useMemo(() => {
    const present = new Set(allFullTests.map((s) => s.batch).filter(Boolean));
    return [...availableBatches].reverse().filter((b) => present.has(b));
  }, [allFullTests, availableBatches]);

  const filteredTests = useMemo(() => {
    return allFullTests.filter((set) => {
      if (schoolFilter !== 'all' && set.school !== schoolFilter) return false;
      if (batchFilter !== 'all' && set.batch !== batchFilter) return false;
      if (onlyNew && !set.isNew) return false;
      if (!matchesFullTestSearch(set, search)) return false;
      return true;
    });
  }, [allFullTests, schoolFilter, batchFilter, onlyNew, search]);

  const visibleTests = useMemo(
    () => (showAllTests ? filteredTests : filteredTests.slice(0, INITIAL_VISIBLE_TESTS)),
    [filteredTests, showAllTests],
  );
  const remainingTests = filteredTests.length - visibleTests.length;

  const groupedByDate = useMemo(() => groupFullTestsByDate(visibleTests), [visibleTests]);

  const selectedTest: FullTestSet | null = useMemo(() => {
    if (selectedSlug) {
      const direct = allFullTests.find((s) => s.slug === selectedSlug);
      if (direct) return direct;
    }
    return filteredTests[0] ?? null;
  }, [selectedSlug, allFullTests, filteredTests]);

  // Keep URL synced with active test when Full Test tab is active
  useEffect(() => {
    if (!isActive || !selectedTest) return;
    try {
      localStorage.setItem('vstep_prompts_last_fulltest_slug', selectedTest.slug);
      window.dispatchEvent(new CustomEvent('vstep:prompts-mode-change'));
    } catch {}
    const targetUrl = `/prompts/fulltest?test=${encodeURIComponent(selectedTest.slug)}`;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl !== targetUrl) {
      window.history.replaceState(null, '', targetUrl);
    }
  }, [isActive, selectedTest]);

  const handleSelectTest = (test: FullTestSet) => {
    setSelectedSlug(test.slug);
    setNotFoundSlug(null);
    setMobileSheet('none');
    if (isActive) {
      window.history.replaceState(
        null,
        '',
        `/prompts/fulltest?test=${encodeURIComponent(test.slug)}`,
      );
    }
    const detailEl = detailSectionRef.current;
    if (detailEl) {
      const rect = detailEl.getBoundingClientRect();
      if (rect.top < 0 || rect.top > window.innerHeight * 0.6) {
        detailEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  const handleResetLocalFilters = () => {
    setSchoolFilter('all');
    setBatchFilter('all');
    setOnlyNew(false);
    setSearch('');
    setShowAllTests(false);
  };

  const handleRandomFullTest = () => {
    const poolBase = filteredTests.length > 0 ? filteredTests : allFullTests;
    if (poolBase.length === 0) return;

    const scopeKey = `${schoolFilter}|${batchFilter}|${onlyNew}|${search.trim()}`;
    if (randomDrawnRef.current.scopeKey !== scopeKey) {
      randomDrawnRef.current = { scopeKey, seenSlugs: new Set() };
    }

    const { seenSlugs } = randomDrawnRef.current;
    if (selectedTest?.slug) seenSlugs.add(selectedTest.slug);

    let pool = poolBase.filter((s) => !seenSlugs.has(s.slug));
    if (pool.length === 0) {
      seenSlugs.clear();
      pool =
        poolBase.length > 1 && selectedTest?.slug
          ? poolBase.filter((s) => s.slug !== selectedTest.slug)
          : poolBase;
    }

    const random = pool[Math.floor(Math.random() * pool.length)];
    seenSlugs.add(random.slug);
    handleSelectTest(random);
  };

  const handleExportCurrentFullTest = () => {
    if (!selectedTest) return;
    const md = generateFullTestMarkdown(selectedTest);
    downloadMarkdownFile(md, `vstep-fulltest-${selectedTest.slug}.md`);
  };

  const datingHref = useMemo(() => {
    const params = new URLSearchParams();
    if (schoolFilter !== 'all') params.set('matruong', schoolFilter);
    else if (settings.school && settings.school !== 'all') params.set('matruong', settings.school);
    if (batchFilter !== 'all') params.set('batch', batchFilter);
    else if (settings.batch && settings.batch !== 'all') params.set('batch', settings.batch);
    const qs = params.toString();
    return qs ? `/dating?${qs}` : '/dating';
  }, [schoolFilter, batchFilter, settings.school, settings.batch]);

  const hasLocalFilters =
    schoolFilter !== 'all' ||
    batchFilter !== 'all' ||
    onlyNew ||
    search.trim().length > 0;

  const newCount = useMemo(
    () => allFullTests.filter((t) => t.isNew).length,
    [allFullTests],
  );

  // Global config options (exact match with PromptSidebar)
  const globalSchoolOptions = useMemo<MultiTagSelectOption[]>(
    () =>
      availableSchools.map((s) => ({
        value: s,
        label: SCHOOL_DISPLAY_NAMES[s] || s,
        shortLabel: s,
      })),
    [availableSchools],
  );

  const globalBatchOptions = useMemo<MultiTagSelectOption[]>(
    () =>
      availableBatches.map((b) => ({
        value: b,
        label: `Đợt ${b}`,
        shortLabel: b,
      })),
    [availableBatches],
  );

  const handleGlobalSchoolsChange = (schools: string[]) => {
    saveExamApiSettings({
      ...settings,
      school: serializeFilterList(schools),
    });
  };

  const handleGlobalBatchesChange = (batches: string[]) => {
    saveExamApiSettings({
      ...settings,
      batch: serializeFilterList(batches),
    });
  };

  const activeLocalFilterCount =
    (schoolFilter !== 'all' ? 1 : 0) +
    (batchFilter !== 'all' ? 1 : 0) +
    (onlyNew ? 1 : 0) +
    (search.trim().length > 0 ? 1 : 0);

  const sidebarContent = (
    <div className="space-y-2.5">
      {/* 1A. Search Box (exact match with PromptSidebar) */}
      <div className="rounded-sm border border-border bg-card p-2.5 shadow-xs">
        <label className="mb-1.5 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          <Search className="h-3 w-3 text-primary" />
          Tìm kiếm đề thi
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setShowAllTests(false);
            }}
            placeholder="Ngày thi, trường, chủ đề..."
            className="h-8 w-full rounded-xs border border-border bg-background pl-8 pr-7 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              aria-label="Xóa từ khóa tìm kiếm"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 1B. Large Local Filter Box: Trường thi & Đợt thi (browse-only) */}
      <div className="rounded-sm border border-border bg-card p-3 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-1.5 border-b border-border/60">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-primary" />
            Lọc Trường & Đợt thi
          </span>
          <span className="text-[11px] font-bold text-primary">
            {filteredTests.length}/{allFullTests.length} bộ
          </span>
        </div>

        {/* Trường thi (Local pill grid) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-foreground">Trường thi</span>
            {schoolFilter !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setSchoolFilter('all');
                  setShowAllTests(false);
                }}
                className="text-[10px] font-semibold text-primary hover:underline cursor-pointer"
              >
                Tất cả
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSchoolFilter('all');
                setShowAllTests(false);
              }}
              className={`col-span-2 flex items-center justify-between rounded-xs px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                schoolFilter === 'all'
                  ? 'bg-[#245b86] text-white shadow-xs'
                  : 'border border-border bg-background text-foreground hover:bg-muted'
              }`}
            >
              <span>Tất cả các trường</span>
              <span
                className={`rounded-xs px-1.5 py-0.5 text-[10px] ${
                  schoolFilter === 'all'
                    ? 'bg-white/20 text-white'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {batchFilter === 'all'
                  ? allFullTests.length
                  : Array.from(schoolCounts.values()).reduce((a, b) => a + b, 0)}
              </span>
            </button>

            {fullTestSchools.map((school) => {
              const active = schoolFilter === school;
              const count = schoolCounts.get(school) ?? 0;
              return (
                <button
                  key={school}
                  type="button"
                  onClick={() => {
                    setSchoolFilter(school);
                    setShowAllTests(false);
                  }}
                  title={SCHOOL_DISPLAY_NAMES[school] || school}
                  className={`flex items-center justify-between rounded-xs px-2 py-1.5 text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#245b86] text-white shadow-xs'
                      : 'border border-border bg-background text-foreground hover:bg-muted'
                  }`}
                >
                  <span className="truncate">{school}</span>
                  <span
                    className={`rounded-xs px-1 py-0.2 text-[10px] ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Đợt thi (Local pill grid) */}
        <div className="space-y-1.5 pt-2 border-t border-border/50">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-foreground">Đợt thi</span>
            {batchFilter !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setBatchFilter('all');
                  setShowAllTests(false);
                }}
                className="text-[10px] font-semibold text-primary hover:underline cursor-pointer"
              >
                Tất cả
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setBatchFilter('all');
                setShowAllTests(false);
              }}
              className={`col-span-2 flex items-center justify-between rounded-xs px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                batchFilter === 'all'
                  ? 'bg-[#245b86] text-white shadow-xs'
                  : 'border border-border bg-background text-foreground hover:bg-muted'
              }`}
            >
              <span>Tất cả các đợt</span>
              <span
                className={`rounded-xs px-1.5 py-0.5 text-[10px] ${
                  batchFilter === 'all'
                    ? 'bg-white/20 text-white'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {schoolFilter === 'all'
                  ? allFullTests.length
                  : Array.from(batchCounts.values()).reduce((a, b) => a + b, 0)}
              </span>
            </button>

            {fullTestBatches.map((batch) => {
              const active = batchFilter === batch;
              const count = batchCounts.get(batch) ?? 0;
              return (
                <button
                  key={batch}
                  type="button"
                  onClick={() => {
                    setBatchFilter(batch);
                    setShowAllTests(false);
                  }}
                  className={`flex items-center justify-between rounded-xs px-2 py-1.5 text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#245b86] text-white shadow-xs'
                      : 'border border-border bg-background text-foreground hover:bg-muted'
                  }`}
                >
                  <span>{batch}</span>
                  <span
                    className={`rounded-xs px-1 py-0.2 text-[10px] ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick toggle: NEW & Reset */}
        {(newCount > 0 || hasLocalFilters) && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/50">
            {newCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setOnlyNew((prev) => !prev);
                  setShowAllTests(false);
                }}
                className={`inline-flex items-center gap-1 rounded-xs border px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                  onlyNew
                    ? 'border-pink-500 bg-pink-500/15 text-pink-700 dark:text-pink-400'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>Đề mới ({newCount})</span>
              </button>
            )}

            {hasLocalFilters && (
              <button
                type="button"
                onClick={handleResetLocalFilters}
                className="ml-auto inline-flex items-center gap-1 rounded-xs px-1.5 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                title="Đặt lại bộ lọc"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Đặt lại</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* 1C. Yellow Global Configuration Box (exact match with PromptSidebar) */}
      <div className="rounded-sm border-2 border-amber-400/90 dark:border-amber-500/60 bg-gradient-to-b from-amber-500/10 via-amber-500/5 to-card dark:from-amber-950/25 dark:via-card dark:to-card p-2.5 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between pb-1.5 border-b border-amber-300/60 dark:border-amber-600/30">
          <span className="text-[11px] font-black uppercase tracking-wider text-amber-900 dark:text-amber-400 flex items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            Trường thi & Đợt thi
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 text-amber-900 dark:text-amber-300 px-2 py-0.5 text-[10px] font-bold">
            <Sparkles className="h-3 w-3 text-amber-600 dark:text-amber-400 animate-pulse" />
            Đồng bộ toàn web
          </span>
        </div>

        <div className="rounded-xs border border-amber-300/80 bg-amber-100/70 dark:border-amber-800/60 dark:bg-amber-950/40 p-2 text-[11px] leading-relaxed text-amber-950 dark:text-amber-200">
          <p className="font-bold flex items-center gap-1 text-amber-950 dark:text-amber-100">
            <span>🎯</span> Cấu hình đề ôn thi trọng tâm:
          </p>
          <p className="mt-0.5 text-[10.5px]">
            Chọn trường & đợt bạn sắp thi tại đây để đồng bộ tự động cho các tab{' '}
            <strong>Speaking</strong>, <strong>Writing</strong> & <strong>Dating</strong>.
          </p>
        </div>

        {hasGlobalScope ? (
          <div className="flex items-start gap-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-1.5 rounded-xs border border-emerald-300 dark:border-emerald-800/60">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <span className="leading-snug">
              Đang áp dụng:{' '}
              <strong>
                {globalSchools.length > 0 ? globalSchools.join(', ') : 'Tất cả trường'}
              </strong>
              {globalBatches.length > 0 ? ` (Đợt ${globalBatches.join(', ')})` : ''}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground bg-muted/40 px-2 py-1.5 rounded-xs border border-border/70">
            <span>Đang áp dụng: Tất cả trường & đợt thi</span>
          </div>
        )}

        <MultiTagSelect
          label="Trường thi mục tiêu:"
          placeholder="Tất cả các trường"
          options={globalSchoolOptions}
          selectedValues={globalSchools}
          onChange={handleGlobalSchoolsChange}
          searchable
          accent="amber"
        />

        <MultiTagSelect
          label="Đợt thi:"
          placeholder="Tất cả các đợt thi"
          options={globalBatchOptions}
          selectedValues={globalBatches}
          onChange={handleGlobalBatchesChange}
        />
      </div>

      {/* 1D. Quick Actions in Sidebar (exact match with PromptSidebar) */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={handleExportCurrentFullTest}
          disabled={!selectedTest}
          className="flex h-8 items-center justify-center gap-1.5 rounded-xs border border-[#7c3aed]/40 bg-[#7c3aed]/10 text-xs font-bold text-[#7c3aed] dark:text-purple-400 transition hover:bg-[#7c3aed]/20 disabled:opacity-50 cursor-pointer"
        >
          <FileDown className="h-3.5 w-3.5" />
          <span>Xuất .md</span>
        </button>

        <button
          type="button"
          onClick={handleRandomFullTest}
          disabled={allFullTests.length === 0}
          className="relative group overflow-hidden flex h-8 items-center justify-center gap-1.5 rounded-xs border border-amber-400 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 text-xs font-black text-amber-950 shadow-xs hover:brightness-105 active:scale-95 disabled:opacity-50 transition cursor-pointer"
        >
          <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/60 to-transparent pointer-events-none" />
          <Dices className="h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 group-hover:scale-110" />
          <span>Bốc ngẫu nhiên</span>
        </button>
      </div>
    </div>
  );

  const examListContent = (
    <>
      {filteredTests.length === 0 ? (
        <div className="p-6 text-center text-xs text-muted-foreground space-y-2">
          <p>Không tìm thấy bộ đề phù hợp bộ lọc.</p>
          <button
            type="button"
            onClick={handleResetLocalFilters}
            className="rounded-xs border border-border bg-background px-2.5 py-1 text-xs font-bold text-foreground hover:bg-muted cursor-pointer"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      ) : (
        <>
          {groupedByDate.map((dateGroup) => (
            <div key={dateGroup.dateLabel} className="border-b border-border/70 last:border-b-0">
              {/* Date Header */}
              <div className="flex items-center justify-between bg-muted/75 px-3 py-1.5 border-b border-border/60">
                <span className="text-[11px] font-black text-foreground flex items-center gap-1.5">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#245b86] dark:bg-sky-400" />
                  {dateGroup.dateLabel}
                </span>
                <span className="text-[10px] font-semibold text-muted-foreground">
                  {dateGroup.sets.length} đề
                </span>
              </div>

              <div className="divide-y divide-border/50">
                {dateGroup.sets.map((set) => {
                  const isActiveItem = selectedTest?.slug === set.slug;
                  const presentBadges = [
                    set.writingTask1.length > 0 ? 'W1' : null,
                    set.writingTask2.length > 0 ? 'W2' : null,
                    set.speakingPart1.length > 0 ? 'S1' : null,
                    set.speakingPart2.length > 0 ? 'S2' : null,
                    set.speakingPart3.length > 0 ? 'S3' : null,
                  ].filter(Boolean) as string[];

                  return (
                    <button
                      key={set.slug}
                      type="button"
                      onClick={() => handleSelectTest(set)}
                      className={`w-full text-left px-3 py-2.5 transition cursor-pointer ${
                        isActiveItem
                          ? 'bg-[#245b86]/12 border-l-3 border-l-[#245b86]'
                          : 'hover:bg-muted/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          {schoolFilter === 'all' && (
                            <span className="rounded-xs bg-[#245b86] px-1.5 py-0.5 text-[10px] font-extrabold text-white shrink-0">
                              {set.school}
                            </span>
                          )}
                          <span className="text-xs font-bold text-foreground truncate">
                            {set.shiftLabel}
                          </span>
                          {set.isNew && (
                            <span className="rounded-xs bg-gradient-to-r from-pink-500 to-rose-500 px-1 py-0.2 text-[9px] font-black text-white uppercase shrink-0">
                              NEW
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-1.5 flex items-center gap-1 flex-wrap">
                        {presentBadges.map((label) => (
                          <span
                            key={label}
                            className="rounded-xs bg-muted px-1.5 py-0.2 text-[9px] font-bold text-foreground/80"
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {remainingTests > 0 && (
            <div className="p-2.5 border-t border-border/60 bg-card">
              <button
                type="button"
                onClick={() => setShowAllTests(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xs border border-border bg-background py-1.5 text-xs font-bold text-foreground transition hover:border-[#245b86] hover:bg-muted cursor-pointer"
              >
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Xem thêm ({remainingTests} bộ đề)</span>
              </button>
            </div>
          )}
        </>
      )}
    </>
  );

  return (
    <div className="flex w-full max-w-full flex-col space-y-2.5 pb-12 sm:pb-6 px-1.5 sm:px-3 lg:px-5">
      {/* 1. Shared PromptHeader (identical to /prompts, adapted for Full Test) */}
      <PromptHeader
        mode="fulltest"
        onSwitchMode={onSwitchMode}
        totalCount={allFullTests.length}
        filteredCount={filteredTests.length}
        datingHref={datingHref}
        isLoading={false}
        selectedSchool={settings.school}
        selectedBatch={settings.batch}
        onOpenExport={handleExportCurrentFullTest}
        onRandomPrompt={handleRandomFullTest}
      />

      {/* MOBILE / TABLET (< lg): Compact 1-row quick bar so the Exam Paper shows immediately on top */}
      <div className="flex lg:hidden items-center gap-2">
        <button
          type="button"
          onClick={() => setMobileSheet('list')}
          className="flex flex-1 min-w-0 items-center justify-between gap-2 rounded-sm border border-border bg-card px-3 py-2 text-left shadow-xs active:bg-muted cursor-pointer"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <CalendarDays className="h-3.5 w-3.5 text-[#245b86] dark:text-sky-400 shrink-0" />
            <span className="text-xs font-bold text-foreground truncate">
              {selectedTest
                ? `${selectedTest.school} · ${selectedTest.examDateLabel}`
                : 'Chọn bộ đề'}
            </span>
            <span className="rounded-xs bg-[#245b86]/15 px-1.5 py-0.2 text-[10px] font-bold text-[#245b86] dark:text-sky-300 shrink-0">
              {filteredTests.length}
            </span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setMobileSheet('filters')}
          className={`flex shrink-0 items-center gap-1.5 rounded-sm border px-3 py-2 text-xs font-bold shadow-xs cursor-pointer ${
            activeLocalFilterCount > 0
              ? 'border-[#245b86] bg-[#245b86] text-white'
              : 'border-border bg-card text-foreground active:bg-muted'
          }`}
        >
          <Filter className="h-3.5 w-3.5 shrink-0" />
          <span>Lọc</span>
          {activeLocalFilterCount > 0 && (
            <span className="rounded-full bg-white/25 px-1.5 text-[10px] font-black">
              {activeLocalFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* 2. Desktop 3-Column Layout (on < lg, Columns 1 & 2 open via bottom sheets so Exam Paper is right on top!) */}
      <div className="flex flex-col lg:flex-row gap-3 w-full items-start">
        {/* COLUMN 1: Left Sidebar (desktop only; mobile uses bottom sheet) */}
        <aside className="hidden lg:block w-64 xl:w-72 shrink-0">
          {sidebarContent}
        </aside>

        {/* COLUMN 2 + COLUMN 3 wrapper */}
        <div className="flex flex-col lg:flex-row gap-3 flex-1 min-w-0 w-full items-start">
          {/* COLUMN 2: Exam Sets List grouped by Exam Date (desktop only; mobile uses bottom sheet) */}
          <section className="hidden lg:block w-[265px] xl:w-[290px] shrink-0">
            <div className="rounded-sm border border-border bg-card shadow-xs overflow-hidden flex flex-col">
              <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <CalendarDays className="h-3.5 w-3.5 text-[#245b86] dark:text-sky-400 shrink-0" />
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-foreground truncate">
                    {schoolFilter === 'all' ? 'Đề theo ngày thi' : `Đề ${schoolFilter} theo ngày`}
                  </span>
                </div>
                <span className="rounded-xs bg-[#245b86]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#245b86] dark:text-sky-300 shrink-0">
                  {filteredTests.length} bộ
                </span>
              </div>

              <div>{examListContent}</div>
            </div>
          </section>

          {/* COLUMN 3: Full Exam Paper (always immediately visible on mobile & desktop) */}
          <main ref={detailSectionRef} className="flex-1 min-w-0 w-full">
            {notFoundSlug && (
              <div className="mb-3 rounded-sm border border-amber-400/60 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                Không tìm thấy bộ đề với mã <code className="font-mono font-bold">{notFoundSlug}</code>. Đang hiển thị bộ đề mới nhất.
              </div>
            )}

            {selectedTest ? (
              <FullTestDetail key={selectedTest.slug} test={selectedTest} />
            ) : (
              <div className="rounded-sm border border-border bg-card p-8 text-center text-sm text-muted-foreground shadow-xs">
                Chọn một bộ đề để xem trọn bộ Writing & Speaking.
              </div>
            )}
          </main>
        </div>
      </div>

      {/* MOBILE BOTTOM SHEET DRAWER (z-[60] above bottom Sidebar) */}
      {mobileSheet !== 'none' && (
        <div
          className="fixed inset-0 z-[60] flex items-end bg-black/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileSheet('none')}
        >
          <div
            className="flex max-h-[82dvh] w-full flex-col overflow-hidden rounded-t-xl border-t border-border bg-background shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-border bg-card px-3.5 py-2.5 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                {mobileSheet === 'list' ? (
                  <CalendarDays className="h-4 w-4 text-[#245b86] dark:text-sky-400 shrink-0" />
                ) : (
                  <Filter className="h-4 w-4 text-[#245b86] dark:text-sky-400 shrink-0" />
                )}
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-foreground truncate">
                  {mobileSheet === 'list'
                    ? `Chọn đề theo ngày (${filteredTests.length} bộ)`
                    : 'Lọc Trường & Đợt thi'}
                </h2>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setMobileSheet(mobileSheet === 'list' ? 'filters' : 'list')
                  }
                  className="rounded-xs border border-border bg-muted/60 px-2 py-1 text-[11px] font-bold text-foreground hover:bg-muted cursor-pointer"
                >
                  {mobileSheet === 'list' ? 'Bộ lọc' : `Xem ${filteredTests.length} đề`}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileSheet('none')}
                  aria-label="Đóng bảng chọn"
                  className="grid h-7 w-7 place-items-center rounded-xs border border-border bg-background text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain">
              {mobileSheet === 'list' ? (
                <div className="bg-card">{examListContent}</div>
              ) : (
                <div className="p-3">{sidebarContent}</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
