'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Dices,
  FileDown,
  Layers,
  Mic,
  PenTool,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type { SkillFilter, PartFilter } from '../types';
import { SCHOOL_DISPLAY_NAMES } from '../types';

export interface MultiTagSelectOption {
  value: string;
  label: string;
  shortLabel?: string;
}

interface MultiTagSelectProps {
  label: string;
  placeholder: string;
  options: MultiTagSelectOption[];
  selectedValues: string[];
  onChange: (values: string[]) => void;
  searchable?: boolean;
  accent?: 'amber' | 'default';
}

export function MultiTagSelect({
  label,
  placeholder,
  options,
  selectedValues,
  onChange,
  searchable = false,
  accent = 'default',
}: MultiTagSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filterText, setFilterText] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && searchable) {
      searchInputRef.current?.focus();
    }
    if (!isOpen && filterText) {
      setFilterText('');
    }
  }, [isOpen, searchable, filterText]);

  const optionMap = useMemo(
    () => new Map(options.map((opt) => [opt.value, opt])),
    [options],
  );

  const filteredOptions = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q),
    );
  }, [options, filterText]);

  const toggleValue = (val: string) => {
    if (selectedValues.includes(val)) {
      onChange(selectedValues.filter((item) => item !== val));
    } else {
      onChange([...selectedValues, val]);
    }
  };

  const removeValue = (val: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(selectedValues.filter((item) => item !== val));
  };

  const borderClass =
    accent === 'amber'
      ? isOpen
        ? 'border-2 border-amber-500 ring-2 ring-amber-400/25'
        : 'border-2 border-amber-300 dark:border-amber-600'
      : isOpen
        ? 'border border-primary ring-2 ring-primary/20'
        : 'border border-border';

  return (
    <div ref={containerRef} className="space-y-1 relative">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-bold text-foreground">{label}</label>
        {selectedValues.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
          >
            Xóa hết ({selectedValues.length})
          </button>
        )}
      </div>

      {/* Trigger box with removable tags */}
      <div
        role="combobox"
        aria-expanded={isOpen}
        tabIndex={0}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen((prev) => !prev);
          }
        }}
        className={`min-h-8 w-full rounded-xs bg-background px-2 py-1 flex items-center justify-between gap-1.5 cursor-pointer transition shadow-2xs ${borderClass}`}
      >
        <div className="flex flex-wrap items-center gap-1 min-w-0 flex-1">
          {selectedValues.length === 0 ? (
            <span className="text-xs font-semibold text-muted-foreground truncate">
              {placeholder}
            </span>
          ) : (
            selectedValues.map((val) => {
              const opt = optionMap.get(val);
              return (
                <span
                  key={val}
                  title={opt?.label || val}
                  className={`inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 text-[11px] font-bold leading-tight ${
                    accent === 'amber'
                      ? 'bg-amber-500/20 text-amber-950 dark:bg-amber-500/25 dark:text-amber-100 border border-amber-400/60'
                      : 'bg-primary/15 text-primary border border-primary/30'
                  }`}
                >
                  <span className="max-w-[110px] truncate">{opt?.shortLabel || val}</span>
                  <button
                    type="button"
                    aria-label={`Bỏ chọn ${opt?.label || val}`}
                    onClick={(e) => removeValue(val, e)}
                    className="rounded-xs p-0.5 hover:bg-black/10 dark:hover:bg-white/15 cursor-pointer"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              );
            })
          )}
        </div>

        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </div>

      {/* Dropdown menu */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 rounded-xs border border-border bg-card shadow-lg overflow-hidden">
          {searchable && (
            <div className="p-1.5 border-b border-border/70 bg-muted/30">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Tìm nhanh..."
                  className="h-7 w-full rounded-xs border border-border bg-background pl-6.5 pr-6 text-[11px] text-foreground outline-none focus:border-primary"
                />
                {filterText && (
                  <button
                    type="button"
                    onClick={() => setFilterText('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="max-h-52 overflow-y-auto p-1 space-y-0.5">
            {!filterText && (
              <button
                type="button"
                onClick={() => {
                  onChange([]);
                  setIsOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xs px-2 py-1.5 text-left text-xs transition cursor-pointer ${
                  selectedValues.length === 0
                    ? 'bg-primary/12 text-primary font-bold'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <span>{placeholder}</span>
                {selectedValues.length === 0 && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            )}

            {filteredOptions.length === 0 ? (
              <p className="px-2 py-2 text-center text-[11px] text-muted-foreground">
                Không tìm thấy mục phù hợp
              </p>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = selectedValues.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleValue(opt.value)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xs px-2 py-1.5 text-left text-xs transition cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/15 text-amber-950 dark:text-amber-200 font-bold'
                        : 'text-foreground hover:bg-muted'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded-xs border transition ${
                        isSelected
                          ? 'border-amber-500 bg-amber-500 text-white'
                          : 'border-border bg-background'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface PromptSidebarProps {
  selectedSkill: SkillFilter;
  selectedPart: PartFilter;
  selectedSchools: string[];
  selectedBatches: string[];
  search: string;
  filteredCount: number;
  counts: Record<string, number>;
  availableSchools: string[];
  availableBatches: string[];
  onSkillSelect: (skill: SkillFilter, part: PartFilter) => void;
  onSchoolsChange: (schools: string[]) => void;
  onBatchesChange: (batches: string[]) => void;
  onSearchChange: (query: string) => void;
  onOpenExport: () => void;
  onRandomPrompt: () => void;
}

export function PromptSidebar({
  selectedSkill,
  selectedPart,
  selectedSchools,
  selectedBatches,
  search,
  filteredCount,
  counts,
  availableSchools,
  availableBatches,
  onSkillSelect,
  onSchoolsChange,
  onBatchesChange,
  onSearchChange,
  onOpenExport,
  onRandomPrompt,
}: PromptSidebarProps) {
  const isAllSelected = selectedSkill === 'all' && selectedPart === 'all';
  const hasActiveScope = selectedSchools.length > 0 || selectedBatches.length > 0;

  const schoolOptions = useMemo<MultiTagSelectOption[]>(
    () =>
      availableSchools.map((s) => ({
        value: s,
        label: SCHOOL_DISPLAY_NAMES[s] || s,
        shortLabel: s,
      })),
    [availableSchools],
  );

  const batchOptions = useMemo<MultiTagSelectOption[]>(
    () =>
      availableBatches.map((b) => ({
        value: b,
        label: `Đợt ${b}`,
        shortLabel: b,
      })),
    [availableBatches],
  );

  return (
    <aside className="w-full md:w-64 lg:w-64 xl:w-72 shrink-0 space-y-2.5">
      {/* 1. Search Box */}
      <div className="rounded-sm border border-border bg-card p-2.5 shadow-xs">
        <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1">
          <Search className="h-3 w-3 text-primary" />
          Tìm kiếm đề thi
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Từ khóa, chủ đề, nội dung..."
            className="h-8 w-full rounded-xs border border-border bg-background pl-8 pr-7 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Phần thi & Kỹ năng (Vertical Navigation) */}
      <div className="rounded-sm border border-border bg-card p-2.5 shadow-xs space-y-2">
        <div className="flex items-center justify-between pb-1.5 border-b border-border/60">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-primary" />
            Phần thi & Kỹ năng
          </span>
          <span className="text-[11px] font-bold text-primary">
            {filteredCount} đề
          </span>
        </div>

        {/* All Prompts Button */}
        <button
          type="button"
          onClick={() => onSkillSelect('all', 'all')}
          className={`flex w-full items-center justify-between rounded-xs px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
            isAllSelected
              ? 'bg-[#245b86] text-white shadow-xs'
              : 'text-foreground hover:bg-muted'
          }`}
        >
          <span className="flex items-center gap-2">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Tất cả đề thi</span>
          </span>
        </button>

        {/* Speaking Section */}
        <div className="space-y-0.5 pt-1">
          <div className="flex items-center justify-between px-2 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
            <span className="flex items-center gap-1.5">
              <Mic className="h-3.5 w-3.5" />
              <span>SPEAKING</span>
            </span>
            <button
              type="button"
              onClick={() => onSkillSelect('speaking', 'all')}
              className={`rounded-xs px-1.5 py-0.2 text-[10px] font-bold cursor-pointer transition ${
                selectedSkill === 'speaking' && selectedPart === 'all'
                  ? 'bg-emerald-600 text-white'
                  : 'text-emerald-600 hover:underline'
              }`}
            >
              Tất cả ({counts.speaking || 0})
            </button>
          </div>

          <div className="space-y-0.5 pl-2">
            {[
              { id: 'speaking-part1', label: 'Part 1: Social Interaction', count: counts['speaking-part1'] },
              { id: 'speaking-part2', label: 'Part 2: Solution Discussion', count: counts['speaking-part2'] },
              { id: 'speaking-part3', label: 'Part 3: Topic Development', count: counts['speaking-part3'] },
            ].map((p) => {
              const active = selectedPart === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSkillSelect('speaking', p.id as PartFilter)}
                  className={`flex w-full items-center justify-between rounded-xs px-2 py-1.5 text-xs transition cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white font-bold shadow-xs'
                      : 'text-muted-foreground hover:bg-emerald-500/10 hover:text-foreground'
                  }`}
                >
                  <span className="truncate pr-1">{p.label}</span>
                  <span className={`rounded-xs px-1.5 py-0.2 text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'}`}>
                    {p.count || 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Writing Section */}
        <div className="space-y-0.5 pt-1 border-t border-border/50">
          <div className="flex items-center justify-between px-2 py-1 text-[11px] font-bold text-blue-700 dark:text-blue-400">
            <span className="flex items-center gap-1.5">
              <PenTool className="h-3.5 w-3.5" />
              <span>WRITING</span>
            </span>
            <button
              type="button"
              onClick={() => onSkillSelect('writing', 'all')}
              className={`rounded-xs px-1.5 py-0.2 text-[10px] font-bold cursor-pointer transition ${
                selectedSkill === 'writing' && selectedPart === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'text-blue-600 hover:underline'
              }`}
            >
              Tất cả ({counts.writing || 0})
            </button>
          </div>

          <div className="space-y-0.5 pl-2">
            {[
              { id: 'writing-task1', label: 'Task 1: Letter / Email', count: counts['writing-task1'] },
              { id: 'writing-task2', label: 'Task 2: Essay Writing', count: counts['writing-task2'] },
            ].map((p) => {
              const active = selectedPart === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSkillSelect('writing', p.id as PartFilter)}
                  className={`flex w-full items-center justify-between rounded-xs px-2 py-1.5 text-xs transition cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white font-bold shadow-xs'
                      : 'text-muted-foreground hover:bg-blue-500/10 hover:text-foreground'
                  }`}
                >
                  <span className="truncate pr-1">{p.label}</span>
                  <span className={`rounded-xs px-1.5 py-0.2 text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'}`}>
                    {p.count || 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Trường thi & Đợt thi (Nổi bật tông vàng hổ phách, Hướng dẫn đồng bộ Speaking & Writing) */}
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

        {/* Hướng dẫn ngắn cho người mới */}
        <div className="rounded-xs border border-amber-300/80 bg-amber-100/70 dark:border-amber-800/60 dark:bg-amber-950/40 p-2 text-[11px] leading-relaxed text-amber-950 dark:text-amber-200">
          <p className="font-bold flex items-center gap-1 text-amber-950 dark:text-amber-100">
            <span>🎯</span> Cấu hình đề ôn thi trọng tâm:
          </p>
          <p className="mt-0.5 text-[10.5px]">
            Chọn một hoặc nhiều trường & đợt bạn sắp thi tại đây. Toàn bộ các tab <strong>Speaking</strong>, <strong>Writing</strong> & <strong>Dating</strong> sẽ tự động đồng bộ và bốc đúng bộ đề đó!
          </p>
        </div>

        {/* Trạng thái áp dụng trực quan */}
        {hasActiveScope ? (
          <div className="flex items-start gap-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-1.5 rounded-xs border border-emerald-300 dark:border-emerald-800/60">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <span className="leading-snug">
              Đang áp dụng:{' '}
              <strong>
                {selectedSchools.length > 0 ? selectedSchools.join(', ') : 'Tất cả trường'}
              </strong>
              {selectedBatches.length > 0 ? ` (Đợt ${selectedBatches.join(', ')})` : ''}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground bg-muted/40 px-2 py-1.5 rounded-xs border border-border/70">
            <span>Đang áp dụng: Tất cả trường & đợt thi</span>
          </div>
        )}

        {/* School Multi-Tag Select */}
        <MultiTagSelect
          label="Trường thi mục tiêu:"
          placeholder="Tất cả các trường"
          options={schoolOptions}
          selectedValues={selectedSchools}
          onChange={onSchoolsChange}
          searchable
          accent="amber"
        />

        {/* Batch Multi-Tag Select */}
        <MultiTagSelect
          label="Đợt thi:"
          placeholder="Tất cả các đợt thi"
          options={batchOptions}
          selectedValues={selectedBatches}
          onChange={onBatchesChange}
        />
      </div>

      {/* 4. Quick Actions in Sidebar */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onOpenExport}
          className="flex h-8 items-center justify-center gap-1.5 rounded-xs border border-[#7c3aed]/40 bg-[#7c3aed]/10 text-xs font-bold text-[#7c3aed] dark:text-purple-400 transition hover:bg-[#7c3aed]/20 cursor-pointer"
        >
          <FileDown className="h-3.5 w-3.5" />
          <span>Xuất .md</span>
        </button>

        {/* Nút Bốc ngẫu nhiên: Óng ánh vàng + Animation xoay xúc xắc */}
        <button
          type="button"
          onClick={onRandomPrompt}
          className="relative group overflow-hidden flex h-8 items-center justify-center gap-1.5 rounded-xs border border-amber-400 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 text-xs font-black text-amber-950 shadow-xs hover:brightness-105 active:scale-95 transition cursor-pointer"
        >
          {/* Vệt sáng óng ánh quét qua (Shimmer Gleam) */}
          <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/60 to-transparent pointer-events-none" />
          <Dices className="h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180 group-hover:scale-110" />
          <span>Bốc ngẫu nhiên</span>
        </button>
      </div>
    </aside>
  );
}
