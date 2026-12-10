'use client';

import React from 'react';
import Link from 'next/link';
import { Database, FileDown, FileStack, Heart } from 'lucide-react';
import { TopHeader } from '@/components/TopHeader';

interface PromptHeaderProps {
  mode?: 'single' | 'fulltest';
  onSwitchMode?: (mode: 'single' | 'fulltest') => void;
  totalCount: number;
  filteredCount: number;
  datingHref: string;
  isLoading: boolean;
  selectedSchool?: string;
  selectedBatch?: string;
  onOpenExport: () => void;
  onRandomPrompt: () => void;
}

export function PromptHeader({
  mode = 'single',
  onSwitchMode,
  totalCount,
  filteredCount,
  datingHref,
  isLoading,
  selectedSchool,
  selectedBatch,
  onOpenExport,
  onRandomPrompt,
}: PromptHeaderProps) {
  const isDatingDisabled = isLoading || filteredCount === 0;
  const isFullTest = mode === 'fulltest';

  return (
    <TopHeader
      icon={Database}
      title="VSTEP Ngân Hàng Đề Thi"
      selectedSchool={selectedSchool}
      selectedBatch={selectedBatch}
      onRandom={onRandomPrompt}
      isLoadingRandom={isLoading || totalCount === 0}
    >
      <div
        className="flex items-center rounded-xs border border-border bg-muted/60 p-0.5 text-[11px] font-bold shrink-0"
        role="tablist"
        aria-label="Chế độ xem ngân hàng đề"
      >
        {onSwitchMode ? (
          <>
            <button
              type="button"
              role="tab"
              aria-selected={!isFullTest}
              onClick={() => onSwitchMode('single')}
              className={`flex items-center gap-1 rounded-xs px-2 py-1 transition cursor-pointer ${
                !isFullTest
                  ? 'bg-[#245b86] text-white shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Database className="h-3 w-3 shrink-0" />
              <span className="hidden sm:inline">Đề lẻ</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isFullTest}
              onClick={() => onSwitchMode('fulltest')}
              title="Xem trọn bộ đề theo từng ngày thi (Writing + Speaking)"
              className={`flex items-center gap-1 rounded-xs px-2 py-1 transition cursor-pointer ${
                isFullTest
                  ? 'bg-[#245b86] text-white shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <FileStack className="h-3 w-3 shrink-0" />
              <span className="hidden sm:inline">Full Test</span>
            </button>
          </>
        ) : (
          <>
            {isFullTest ? (
              <Link
                href="/prompts"
                role="tab"
                aria-selected={false}
                className="flex items-center gap-1 rounded-xs px-2 py-1 text-muted-foreground transition hover:text-foreground"
              >
                <Database className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline">Đề lẻ</span>
              </Link>
            ) : (
              <span
                role="tab"
                aria-selected={true}
                className="flex items-center gap-1 rounded-xs bg-[#245b86] px-2 py-1 text-white shadow-2xs"
              >
                <Database className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline">Đề lẻ</span>
              </span>
            )}
            {isFullTest ? (
              <span
                role="tab"
                aria-selected={true}
                className="flex items-center gap-1 rounded-xs bg-[#245b86] px-2 py-1 text-white shadow-2xs"
              >
                <FileStack className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline">Full Test</span>
              </span>
            ) : (
              <Link
                href="/prompts/fulltest"
                role="tab"
                aria-selected={false}
                title="Xem trọn bộ đề theo từng ngày thi (Writing + Speaking)"
                className="flex items-center gap-1 rounded-xs px-2 py-1 text-muted-foreground transition hover:text-foreground"
              >
                <FileStack className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline">Full Test</span>
              </Link>
            )}
          </>
        )}
      </div>

      {isDatingDisabled ? (
        <span
          aria-disabled="true"
          title="Không có đề phù hợp bộ lọc để ôn nhanh"
          className="btn-dating-pink flex h-7 w-7 sm:w-auto items-center justify-center gap-1.5 rounded-xs sm:px-2.5 text-xs font-extrabold opacity-50 cursor-not-allowed shrink-0"
        >
          <Heart className="h-3.5 w-3.5 shrink-0 fill-white text-white" />
          <span className="hidden sm:inline text-[11px] font-black tracking-tight">Dating</span>
        </span>
      ) : (
        <Link
          href={datingHref}
          title={`Mở app ôn đề kiểu Dating (${filteredCount} đề đang lọc)`}
          aria-label="Mở ứng dụng ôn đề kiểu Dating"
          className="btn-dating-pink group flex h-7 w-7 sm:w-auto items-center justify-center gap-1.5 rounded-xs sm:px-2.5 text-xs font-extrabold transition hover:brightness-110 active:scale-95 cursor-pointer shrink-0"
        >
          <Heart className="h-3.5 w-3.5 shrink-0 fill-white text-white transition-transform duration-300 group-hover:scale-115" />
          <span className="hidden sm:inline text-[11px] font-black tracking-tight">Dating</span>
        </Link>
      )}

      <button
        type="button"
        onClick={onOpenExport}
        title="Xuất ngân hàng đề ra file Markdown"
        aria-label="Xuất ngân hàng đề ra file Markdown"
        className="flex h-7 w-7 sm:w-auto items-center justify-center gap-1.5 rounded-xs bg-[#7c3aed] sm:px-2.5 text-xs font-bold text-white transition hover:bg-[#6d28d9] active:scale-95 cursor-pointer shadow-xs shrink-0"
      >
        <FileDown className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden sm:inline">Xuất Markdown</span>
      </button>
    </TopHeader>
  );
}
