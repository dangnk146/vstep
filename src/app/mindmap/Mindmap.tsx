'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  GraduationCap,
  Trees,
  Heart,
  HeartPulse,
  Cpu,
  Briefcase,
  Compass,
  Users,
  Search,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Copy,
  Check,
  FolderTree,
  Move,
  Lightbulb,
  FileText,
  Eye,
  EyeOff,
  Layers,
  LoaderCircle,
  TrendingUp,
} from 'lucide-react';
import { MINDMAP_HUBS, HubMetadata, MindmapTopic, MindmapNode, normalizeTopic } from './data';
import { TopHeader } from '@/components/TopHeader';
import { ExamTrendsView } from './ExamTrendsView';
import {
  computeTrendReport,
  formatShortDate,
  type SubtopicTrendRow,
  type TrendDatasetResponse,
} from '@/lib/examTrendsShared';

interface PathEdge {
  id: string;
  d: string;
  color: string;
}

// Highlight matched search keywords
function HighlightText({ text, query }: { text: string; query: string }) {
  if (!query || !query.trim()) {
    return <span>{text}</span>;
  }

  const trimmedQuery = query.trim().toLowerCase();
  const index = text.toLowerCase().indexOf(trimmedQuery);

  if (index === -1) {
    return <span>{text}</span>;
  }

  const before = text.slice(0, index);
  const match = text.slice(index, index + trimmedQuery.length);
  const after = text.slice(index + trimmedQuery.length);

  return (
    <span>
      {before}
      <mark className="rounded-xs bg-amber-300 px-0.5 font-bold text-amber-950 dark:bg-amber-400 dark:text-amber-950">
        {match}
      </mark>
      <HighlightText text={after} query={query} />
    </span>
  );
}

// Check if node or its descendants match search query
function nodeMatchesQuery(node: MindmapNode, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  if (node.title.toLowerCase().includes(q)) return true;
  if (node.viTitle && node.viTitle.toLowerCase().includes(q)) return true;
  if (node.keywords?.some((k) => k.word.toLowerCase().includes(q) || k.meaning.toLowerCase().includes(q))) {
    return true;
  }
  if (
    node.areSkeleton &&
    (node.areSkeleton.answer.toLowerCase().includes(q) ||
      node.areSkeleton.answerVi.toLowerCase().includes(q) ||
      node.areSkeleton.reason.toLowerCase().includes(q) ||
      node.areSkeleton.reasonVi.toLowerCase().includes(q) ||
      node.areSkeleton.example.toLowerCase().includes(q) ||
      node.areSkeleton.exampleVi.toLowerCase().includes(q))
  ) {
    return true;
  }
  if (
    node.items?.some((item) => {
      if (typeof item === 'string') return item.toLowerCase().includes(q);
      return item.text.toLowerCase().includes(q) || (item.viText && item.viText.toLowerCase().includes(q));
    })
  ) {
    return true;
  }
  if (node.children?.some((child) => nodeMatchesQuery(child, query))) {
    return true;
  }
  return false;
}

// =========================================================================
// 2-COLUMN CLEAN OUTLINE VIEW (UNIFIED WITH /prompts & /speaking)
// =========================================================================
function OutlineDocumentView({
  hubs,
  activeTopicId,
  activeTopic,
  isLoading,
  onSelectTopic,
  searchQuery,
  onSearchChange,
  showVietnamese,
  onCopy,
  getTopicIcon,
  subtopicTrendMap,
  unclassifiedCount,
  onOpenTrends,
  externalSubtopicId,
  onClearExternalSubtopic,
}: {
  hubs: HubMetadata[];
  activeTopicId: string;
  activeTopic: MindmapTopic | null;
  isLoading: boolean;
  onSelectTopic: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  showVietnamese: boolean;
  onCopy: (text: string, id?: string) => void;
  getTopicIcon: (iconName: string) => React.ReactNode;
  subtopicTrendMap: Record<string, SubtopicTrendRow>;
  unclassifiedCount: number;
  onOpenTrends: (focusSubtopicId?: string) => void;
  externalSubtopicId: string | null;
  onClearExternalSubtopic: () => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeSubtopicId, setActiveSubtopicId] = useState<string | null>(null);

  useEffect(() => {
    if (!externalSubtopicId || isLoading || !activeTopic) return;
    const timer = setTimeout(() => {
      setActiveSubtopicId(externalSubtopicId);
      const el = document.getElementById(`topic-${externalSubtopicId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      onClearExternalSubtopic();
    }, 80);
    return () => clearTimeout(timer);
  }, [externalSubtopicId, isLoading, activeTopic, onClearExternalSubtopic]);

  const activeBranches = useMemo(() => {
    if (!activeTopic) return [];
    return [...(activeTopic.leftBranches || []), ...(activeTopic.rightBranches || [])];
  }, [activeTopic]);

  // Filter branches & children by search query
  const filteredBranches = useMemo(() => {
    if (!searchQuery.trim()) return activeBranches;
    return activeBranches
      .map((branch) => ({
        ...branch,
        children: (branch.children || []).filter((sub) => nodeMatchesQuery(sub, searchQuery)),
      }))
      .filter((branch) => branch.children.length > 0);
  }, [activeBranches, searchQuery]);

  const totalTopicsInHub = useMemo(
    () => activeBranches.reduce((acc, b) => acc + (b.children?.length || 0), 0),
    [activeBranches]
  );

  const filteredTopicsCount = useMemo(
    () => filteredBranches.reduce((acc, b) => acc + (b.children?.length || 0), 0),
    [filteredBranches]
  );

  const handleCopyTopic = (subtopic: MindmapNode) => {
    let text = `${subtopic.title}\n`;
    if (subtopic.keywords?.length) {
      text += `Keywords: ${subtopic.keywords.map((k) => `${k.word} (${k.meaning})`).join(', ')}\n`;
    }
    if (subtopic.items?.length) {
      subtopic.items.forEach((it, idx) => {
        const t = typeof it === 'string' ? it : it.text;
        const v = typeof it === 'string' ? '' : it.viText ? ` - ${it.viText}` : '';
        text += `${idx + 1}. ${t}${v}\n`;
      });
    }
    if (subtopic.areSkeleton) {
      const are = subtopic.areSkeleton;
      text += `[A] ${are.answer}\n[R] ${are.reason}\n[E] ${are.example}\n`;
    }
    onCopy(text, subtopic.id);
    setCopiedId(subtopic.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const scrollToTopic = (id: string) => {
    setActiveSubtopicId(id);
    const el = document.getElementById(`topic-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Global topic counter across current hub for clean numbering (1, 2, 3...)
  let topicCounter = 0;
  let sidebarCounter = 0;

  const getBranchEnTitle = (id: string, viTitle: string) => {
    const enBranchMap: Record<string, string> = {
      'edu-group-reading-books': 'Books, E-books & Libraries',
      'edu-group-language-technology': 'Languages, AI & Learning Tools',
      'edu-group-university-skills': 'Higher Ed, Soft Skills & Discipline',
      'health-group-diet-nutrition': 'Nutrition, Diet & Eating Habits',
      'health-group-sports-mental': 'Sports, Mental Health & Lifestyle',
      'tech-group-social-media': 'Social Media, Cybercrime & AI',
      'tech-group-shopping-smart': 'E-Commerce, Cashless & Tech Waste',
      'work-group-employment-career': 'Self-Employment, Remote & Careers',
      'work-group-skills-success': 'Workplace Skills, Balance & Finance',
      'soc-group-family-relationships': 'Family, Marriage & Relationships',
      'soc-group-urban-environment-travel': 'Urban Life, Transport & Environment',
    };
    return enBranchMap[id] || viTitle;
  };

  return (
    <div className="flex flex-col md:flex-row gap-3 w-full items-start select-text">
      {/* =========================================================================
          CỘT 1: SIDEBAR DANH MỤC CHỦ ĐỀ & ĐỀ MỤC (Tiếng Anh 100%, Full nội dung, Không sticky)
          ========================================================================= */}
      <aside className="w-full md:w-64 lg:w-72 xl:w-80 shrink-0 space-y-2.5">
        {/* 1. Ô tìm kiếm */}
        <div className="rounded-sm border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 shadow-xs">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1">
            <Search className="h-3 w-3 text-[#245b86] dark:text-sky-400" />
            Tìm kiếm chủ đề & từ vựng
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search topics (books, AI, charity...)"
              className="h-8 w-full rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/80 pl-8 pr-7 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-[#245b86] dark:focus:border-sky-400 select-text"
            />
            {searchQuery && (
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

        {/* 2. Chọn 6 Nhóm Chủ đề lớn (Hubs) */}
        <div className="rounded-sm border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/80 dark:border-slate-800">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-[#245b86] dark:text-sky-400" />
              5 Topic Hubs & Task 1 Letters
            </span>
            <span className="text-[11px] font-bold text-[#245b86] dark:text-sky-400">
              {isLoading ? '...' : `${filteredTopicsCount}/${totalTopicsInHub}`}
            </span>
          </div>

          <div className="space-y-0.5">
            {hubs.map((t) => {
              const active = t.id === activeTopicId;

              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelectTopic(t.id);
                    setActiveSubtopicId(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-xs px-2.5 py-1.5 text-xs font-bold transition cursor-pointer min-w-0 ${
                    active
                      ? 'bg-[#245b86] text-white shadow-xs'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate min-w-0">
                    {getTopicIcon(t.icon)}
                    <span className="truncate">{t.title}</span>
                  </span>
                  <span
                    className={`rounded-xs px-1.5 py-0.2 text-[10px] shrink-0 ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {t.topicCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Lối mở nhanh sang Thẻ lật + Dating toàn bộ từ vựng (5 Topic Hubs) */}
        <Link
          href="/mindmap/dating"
          className="flex w-full items-center justify-between gap-2 rounded-sm border border-pink-300/70 dark:border-pink-800/70 bg-pink-50/70 dark:bg-pink-950/30 px-2.5 py-2 text-left transition hover:bg-pink-100/80 dark:hover:bg-pink-950/55 shadow-xs"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span className="btn-dating-pink grid h-6 w-6 shrink-0 place-items-center rounded-md">
              <Heart className="h-3.5 w-3.5 fill-white text-white" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold text-pink-700 dark:text-pink-300 truncate">
                Thẻ lật · Ôn toàn bộ từ vựng
              </span>
              <span className="block text-[10px] text-slate-600 dark:text-slate-400 truncate">
                Tất cả 5 Topic Hubs · Random theo ngày
              </span>
            </span>
          </span>
        </Link>

        {/* Lối mở riêng sang mục Phân tích Xu hướng đề & Đề chưa gom nhánh */}
        <button
          type="button"
          onClick={() => onOpenTrends()}
          className="flex w-full items-center justify-between gap-2 rounded-sm border border-[#245b86]/35 dark:border-sky-800/70 bg-sky-50/70 dark:bg-sky-950/35 px-2.5 py-2 text-left transition hover:bg-sky-100/80 dark:hover:bg-sky-950/60 shadow-xs cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <TrendingUp className="h-4 w-4 shrink-0 text-[#245b86] dark:text-sky-400" />
            <span className="min-w-0">
              <span className="block text-xs font-bold text-[#245b86] dark:text-sky-300 truncate">
                Xu hướng đề thi thực tế
              </span>
              <span className="block text-[10px] text-slate-600 dark:text-slate-400 truncate">
                Tỷ trọng đợt, liên trường & đề lẻ
              </span>
            </span>
          </span>
          {unclassifiedCount > 0 && (
            <span className="rounded-xs bg-amber-100 dark:bg-amber-950/80 border border-amber-300/80 dark:border-amber-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300 shrink-0">
              {unclassifiedCount} lẻ
            </span>
          )}
        </button>

        {/* 3. Đề mục cấp 1 & Các chủ đề con của Hub đang chọn (Full nội dung, Không scrollbar nội bộ, Tiếng Anh) */}
        {isLoading ? (
          <div className="rounded-sm border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col items-center justify-center space-y-2 text-muted-foreground shadow-xs">
            <LoaderCircle className="h-5 w-5 animate-spin text-[#245b86] dark:text-sky-400" />
            <span className="text-xs font-semibold">Đang tải đề mục...</span>
          </div>
        ) : (
          <div className="rounded-sm border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 shadow-xs space-y-2.5">
            {activeBranches.map((branch, bIdx) => {
              const children = branch.children || [];
              return (
                <div
                  key={branch.id}
                  className={`space-y-1 ${bIdx > 0 ? 'pt-2 border-t border-slate-200/80 dark:border-slate-800' : ''}`}
                >
                  <div className="px-1 text-[11px] font-bold uppercase tracking-wide text-purple-700 dark:text-purple-400">
                    Part {bIdx + 1}: {getBranchEnTitle(branch.id, branch.title)}
                  </div>

                  <div className="space-y-0.5">
                    {children.map((sub) => {
                      sidebarCounter++;
                      const isSelected = activeSubtopicId === sub.id;
                      const matched = nodeMatchesQuery(sub, searchQuery);
                      const enMatch = sub.title.match(/\(([^)]+)\)/);
                      const enTitle = enMatch ? enMatch[1].trim() : sub.title;

                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => scrollToTopic(sub.id)}
                          className={`flex w-full items-center justify-between rounded-xs px-2 py-1 text-left text-xs transition cursor-pointer min-w-0 ${
                            !matched
                              ? 'opacity-35'
                              : isSelected
                              ? 'bg-[#245b86]/10 font-bold text-[#245b86] dark:bg-sky-950/70 dark:text-sky-200 border-l-2 border-[#245b86] dark:border-sky-400'
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-foreground'
                          }`}
                        >
                          <span className="truncate min-w-0 flex-1">
                            {sidebarCounter}. {enTitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </aside>

      {/* =========================================================================
          CỘT 2: NỘI DUNG CHI TIẾT (Phối màu Indigo/Slate dịu mắt, tương phản cao, Mở 100%)
          ========================================================================= */}
      <main className="flex-1 min-w-0 space-y-3 w-full select-text">
        {isLoading ? (
          <div className="rounded-sm border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 flex flex-col items-center justify-center space-y-3 min-h-[360px] shadow-xs">
            <LoaderCircle className="h-8 w-8 animate-spin text-[#245b86] dark:text-sky-400" />
            <p className="text-sm font-bold text-foreground">Đang tải dữ liệu chủ đề...</p>
            <p className="text-xs text-muted-foreground text-center">
              Vui lòng chờ giây lát trong khi hệ thống nạp các câu hỏi và từ vựng thi thật.
            </p>
          </div>
        ) : filteredBranches.length === 0 ? (
          <div className="rounded-sm border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
            <p className="text-sm font-bold text-foreground">Không tìm thấy chủ đề phù hợp</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Thử tìm với từ khóa khác hoặc chuyển sang nhóm chủ đề lớn bên trái.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* BẢNG KHUNG LẮP RÁP CHUẨN VLU (/vstep-b2-template-hints) */}
            {activeTopicId !== 'letters' ? (
              <div className="rounded-sm border border-[#245b86]/30 dark:border-sky-800/60 bg-slate-50/90 dark:bg-slate-900/95 p-3 shadow-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-200 dark:border-slate-800 pb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#245b86] dark:text-sky-300">
                    📐 Khung Lắp Ráp Chuẩn VLU (Template + A-R-E — Đồng bộ /vstep-b2-template-hints)
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Từ vựng nhánh ➔ Lắp trực tiếp vào 4 phần thi Speaking &amp; Writing Task 2
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                  <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2 space-y-0.5">
                    <div className="font-bold text-[#245b86] dark:text-sky-300">
                      1. Writing Task 2 (4 Dạng)
                    </div>
                    <div className="text-[11px] text-muted-foreground leading-snug">
                      Discuss • Agree/Disagree • Adv–Disadv • Causes/Effects–Solutions. Thân bài 2 đoạn (<code>A very important point...</code> / <code>In fact...</code> / <code>Ruột Solutions</code>) + Khung <code>Balance</code> / <code>Practical Solution</code>.
                    </div>
                  </div>
                  <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2 space-y-0.5">
                    <div className="font-bold text-emerald-700 dark:text-emerald-400">
                      2. 4 Trục Lý Do A-R-E
                    </div>
                    <div className="text-[11px] text-muted-foreground leading-snug">
                      <strong>A</strong> (Trả lời thẳng) ➔ <strong>R</strong> (<code>Physical health</code> • <code>Mental health</code> • <code>Broaden knowledge</code> • <code>Peace &amp; Privacy</code>) ➔ <strong>E</strong> (Ví dụ 4W).
                    </div>
                  </div>
                  <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2 space-y-0.5">
                    <div className="font-bold text-amber-700 dark:text-amber-300">
                      3. Speaking Part 2 (KHEN / CHÊ)
                    </div>
                    <div className="text-[11px] text-muted-foreground leading-snug">
                      Quét ngược loại B/C bằng <strong>CHÊ-1 → CHÊ-8</strong>; chọn A theo <strong>KHEN-0 → KHEN-5</strong> và mở rộng <strong>KHEN 2</strong> theo A-R-E.
                    </div>
                  </div>
                  <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2 space-y-0.5">
                    <div className="font-bold text-purple-700 dark:text-purple-400">
                      4. Speaking Part 3 (Mindmap)
                    </div>
                    <div className="text-[11px] text-muted-foreground leading-snug">
                      <code>Firstly, it is the fact that...</code> / <code>Secondly, it is obvious that...</code> / <code>Finally, we cannot deny that...</code> + đổi từ loại (<code>Adj/N/V</code>) + Follow-up 2 câu.
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-sm border border-[#245b86]/30 dark:border-sky-800/60 bg-slate-50/90 dark:bg-slate-900/95 p-3 shadow-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-200 dark:border-slate-800 pb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#245b86] dark:text-sky-300">
                    ✉️ Khung Writing Task 1 Chuẩn VLU (Formal / Informal + Khung Chức Năng A–K)
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Xác định loại thư ➔ Liệt kê đủ Y1, Y2, Y3 ➔ Lắp khung A–K + A-R-E ngắn
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2 space-y-0.5">
                    <div className="font-bold text-[#245b86] dark:text-sky-300">Mở &amp; Kết Formal (VLU)</div>
                    <div className="text-[11px] text-muted-foreground leading-snug">
                      <code>My name is Tom. I am 23 years old... UIT - VNUHCM... I am writing this email to...</code> ➔ Kết: <code>Best regards, Tom.</code>
                    </div>
                  </div>
                  <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2 space-y-0.5">
                    <div className="font-bold text-emerald-700 dark:text-emerald-400">Mở &amp; Kết Informal (VLU)</div>
                    <div className="text-[11px] text-muted-foreground leading-snug">
                      <code>I was very delighted to receive your letter. How have you been doing?...</code> ➔ Kết: <code>Drop me a line... Best regards, Your friend.</code>
                    </div>
                  </div>
                  <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2 space-y-0.5">
                    <div className="font-bold text-amber-700 dark:text-amber-300">Khung Thân Bài A–K</div>
                    <div className="text-[11px] text-muted-foreground leading-snug">
                      Request (B) • Question (C) • Provide Info (D) • Problem/Explain (E–F) • Suggestion (G) • Opinion (H) • Formal Reply (I) • Inquiry (J) • Informal Chunks (K).
                    </div>
                  </div>
                </div>
              </div>
            )}

            {filteredBranches.map((branch, bIdx) => {
              const children = branch.children || [];
              const branchKeywords = branch.keywords || [];

              return (
                <section key={branch.id} className="space-y-2.5">
                  {/* Đề mục cấp 1 + Kho Từ Vựng Dùng Chung Của Nhánh Lớn */}
                  <div className="rounded-sm border-l-4 border-l-[#245b86] dark:border-l-sky-500 bg-white dark:bg-slate-900 border border-[#245b86]/25 dark:border-slate-800 shadow-xs overflow-hidden">
                    <div className="flex items-center justify-between bg-[#245b86]/10 dark:bg-slate-800/90 px-3 py-2">
                      <div>
                        <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-[#245b86] dark:text-sky-200">
                          Phần {bIdx + 1}: {branch.title}
                        </h2>
                        {branch.viTitle && (
                          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                            {branch.viTitle}
                          </p>
                        )}
                      </div>
                      <span className="text-[11px] font-semibold text-[#245b86] dark:text-sky-300 bg-[#245b86]/15 dark:bg-slate-700 px-2 py-0.5 rounded-xs shrink-0">
                        {children.length} chủ đề cốt lõi
                      </span>
                    </div>

                    {/* Kho Từ Vựng Dùng Chung Cấp Nhánh Lớn (Đánh số 1, 2, 3...) */}
                    {branchKeywords.length > 0 && (
                      <div className="p-3 bg-amber-50/40 dark:bg-slate-950/60 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                              📚 Kho Từ Vựng Gốc Dùng Chung Cho Cả Nhánh ({branchKeywords.length} từ/cụm từ):
                            </div>
                            <div className="text-[10px] font-normal text-muted-foreground">
                              Các chủ đề bên dưới kế thừa trực tiếp bộ từ này
                            </div>
                          </div>
                          <Link
                            href={`/mindmap/dating?hub=${encodeURIComponent(activeTopicId)}&branch=${encodeURIComponent(branch.id)}`}
                            className="btn-dating-pink inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-[11px] font-extrabold transition hover:brightness-110 active:scale-95"
                          >
                            <Heart className="h-3 w-3 fill-white text-white" />
                            <span>Ôn nhánh này</span>
                          </Link>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-1 text-xs">
                          {branchKeywords.map((kw, kIdx) => (
                            <div key={kIdx} className="flex items-baseline gap-1 leading-snug py-0.5 border-b border-dashed border-slate-200/70 dark:border-slate-800/70">
                              <span className="font-bold text-amber-700 dark:text-amber-400 shrink-0 text-[11px]">
                                {kIdx + 1}.
                              </span>
                              <strong className="font-bold text-slate-900 dark:text-slate-100">
                                <HighlightText text={kw.word} query={searchQuery} />:
                              </strong>
                              {showVietnamese && (
                                <span className="text-slate-600 dark:text-slate-400 text-[11px]">
                                  <HighlightText text={kw.meaning} query={searchQuery} />
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Danh sách các chủ đề con */}
                  <div className="space-y-2.5">
                    {children.map((subtopic) => {
                      topicCounter++;
                      const items = subtopic.items || [];
                      const keywords = subtopic.keywords || [];
                      const examTags = subtopic.examTags || [];
                      const are = subtopic.areSkeleton;
                      const isCopied = copiedId === subtopic.id;
                      const isHighlighted = activeSubtopicId === subtopic.id;

                      const enMatch = subtopic.title.match(/\(([^)]+)\)/);
                      const enTitle = enMatch ? enMatch[1].trim() : subtopic.title;
                      const viTitle = subtopic.title.includes('(') ? subtopic.title.split('(')[0].trim() : (subtopic.viTitle || '');
                      const trendRow = subtopicTrendMap[subtopic.id];

                      return (
                        <article
                          key={subtopic.id}
                          id={`topic-${subtopic.id}`}
                          className={`scroll-mt-14 rounded-sm border p-3.5 shadow-xs space-y-2.5 transition select-text ${
                            isHighlighted
                              ? 'border-[#245b86] ring-1 ring-[#245b86]/40 bg-white dark:bg-slate-900'
                              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          {/* 1. Tên chủ đề */}
                          <div className="flex items-start justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2">
                            <div className="space-y-0.5">
                              <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug flex items-baseline gap-1.5 flex-wrap">
                                <span className="inline-flex h-5 items-center justify-center rounded-xs bg-[#245b86] text-white dark:bg-sky-500/25 dark:text-sky-300 dark:border dark:border-sky-500/40 font-bold text-[11px] px-1.5 shadow-2xs shrink-0">
                                  #{topicCounter}
                                </span>
                                <span className="text-slate-900 dark:text-slate-100">
                                  <HighlightText text={viTitle || enTitle} query={searchQuery} />
                                </span>
                                {viTitle && enTitle && viTitle !== enTitle && (
                                  <span className="text-xs font-semibold text-[#245b86] dark:text-sky-400">
                                    (<HighlightText text={enTitle} query={searchQuery} />)
                                  </span>
                                )}
                              </h3>
                              {/* Nhãn số liệu thực nghiệm đối chiếu từ index.json */}
                              {trendRow && trendRow.totalCount > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => onOpenTrends(subtopic.id)}
                                    title="Mở đối chiếu danh sách đề thực tế thuộc chủ đề này trong mục Xu hướng đề"
                                    className="inline-flex items-center gap-1 rounded-2xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#245b86] hover:text-[#245b86] dark:hover:border-sky-500 dark:hover:text-sky-300 transition cursor-pointer"
                                  >
                                    <TrendingUp className="h-3 w-3 text-[#245b86] dark:text-sky-400" />
                                    <span>
                                      {trendRow.totalCount} đề • {trendRow.schoolCount} trường
                                      {trendRow.latestDate ? ` • ${formatShortDate(trendRow.latestDate)}` : ''}
                                    </span>
                                  </button>
                                  {trendRow.badges.includes('emerging') && (
                                    <span className="inline-flex items-center rounded-2xs border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                                      Mới xuất hiện
                                    </span>
                                  )}
                                  {trendRow.badges.includes('rising') && (
                                    <span className="inline-flex items-center rounded-2xs border border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/60 px-1.5 py-0.5 text-[10px] font-bold text-[#245b86] dark:text-sky-300">
                                      Tăng tỷ trọng
                                    </span>
                                  )}
                                  {trendRow.badges.includes('multi-school') && (
                                    <span className="inline-flex items-center rounded-2xs border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                                      Liên trường
                                    </span>
                                  )}
                                </div>
                              )}
                              {/* Đề thi thực tế áp dụng */}
                              {examTags.length > 0 && (
                                <div className="flex flex-wrap gap-1 pt-1">
                                  {examTags.map((tag, tIdx) => (
                                    <span
                                      key={tIdx}
                                      className="inline-flex items-center rounded-2xs bg-sky-50 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800/70 px-1.5 py-0.5 text-[11px] font-semibold text-[#245b86] dark:text-sky-300"
                                    >
                                      🎯 <HighlightText text={tag} query={searchQuery} />
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleCopyTopic(subtopic)}
                              title="Sao chép chủ đề này"
                              className="flex h-6 shrink-0 items-center gap-1 rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-2 text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-foreground cursor-pointer transition"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                  <span className="text-emerald-600 dark:text-emerald-400">Đã chép</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Chép</span>
                                </>
                              )}
                            </button>
                          </div>

                          {/* 2. Từ vựng kế thừa trọng tâm trong chủ đề này */}
                          {keywords.length > 0 && (
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1.5 text-xs leading-relaxed">
                              <span className="font-bold text-rose-700 dark:text-rose-300 shrink-0">
                                {activeTopicId === 'letters' ? 'Cụm từ ăn điểm:' : 'Từ vựng kế thừa:'}
                              </span>
                              {keywords.map((kw, kIdx) => (
                                <span
                                  key={kIdx}
                                  className="inline-flex items-baseline rounded-xs bg-rose-50/90 dark:bg-rose-500/15 px-1.5 py-0.5 border border-rose-200 dark:border-rose-500/40"
                                >
                                  <strong className="font-bold text-rose-950 dark:text-rose-100">
                                    <HighlightText text={kw.word} query={searchQuery} />
                                  </strong>
                                  {showVietnamese && (
                                    <span className="text-rose-700/80 dark:text-rose-300/80 ml-1 text-[11px]">
                                      (<HighlightText text={kw.meaning} query={searchQuery} />)
                                    </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* 3. Chuỗi phát triển ý bậc thang (hoặc 6 Mẫu câu hữu ích cho Writing Task 1) */}
                          {items.length > 0 && (
                            <div className="space-y-2 text-xs sm:text-[13px] leading-relaxed">
                              {items.map((item, itIdx) => {
                                const text = typeof item === 'string' ? item : item.text;
                                const viText = typeof item === 'string' ? undefined : item.viText;
                                const badge = typeof item === 'string' ? undefined : item.badge;

                                return (
                                  <div
                                    key={itIdx}
                                    className="rounded-xs border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/40 p-2.5 space-y-1"
                                  >
                                    {badge && (
                                      <div className="text-[11px] font-bold text-[#245b86] dark:text-sky-400">
                                        {badge}
                                      </div>
                                    )}
                                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                                      <HighlightText text={text} query={searchQuery} />
                                    </div>
                                    {showVietnamese && viText && (
                                      <div className="text-muted-foreground text-xs">
                                        ➔ <HighlightText text={viText} query={searchQuery} />
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* 4. Khung Phản Xạ Speaking & Lắp Ráp Template (hoặc Đề & Bài Mẫu Hoàn Chỉnh cho Writing Task 1) */}
                          {are && (
                            <div className="rounded-xs border-l-4 border-l-emerald-600 dark:border-l-emerald-500 border border-slate-200/80 dark:border-slate-800 bg-emerald-50/30 dark:bg-slate-950/85 p-3 space-y-2 text-xs leading-relaxed shadow-2xs">
                              {activeTopicId === 'letters' ? (
                                <>
                                  <div className="space-y-1">
                                    <span className="inline-flex items-center font-bold text-amber-800 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/80 px-1.5 py-0.5 rounded-2xs">
                                      📝 Đề Bài Minh Họa Thực Tế
                                    </span>
                                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                                      <HighlightText text={are.answer} query={searchQuery} />
                                    </p>
                                    {showVietnamese && (
                                      <p className="text-muted-foreground">({are.answerVi})</p>
                                    )}
                                  </div>
                                  <div className="space-y-1 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                                    <span className="inline-flex items-center font-bold text-[#245b86] dark:text-sky-300 bg-sky-100/80 dark:bg-sky-950/80 px-1.5 py-0.5 rounded-2xs">
                                      🧭 Dàn Ý 4 Đoạn
                                    </span>
                                    <p className="font-medium text-slate-700 dark:text-slate-300">
                                      <HighlightText text={are.reason} query={searchQuery} />
                                    </p>
                                  </div>
                                  <div className="space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                                    <div className="flex items-center justify-between">
                                      <span className="inline-flex items-center font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/80 px-1.5 py-0.5 rounded-2xs">
                                        ✍️ Bài Viết Mẫu Hoàn Chỉnh (Model Letter)
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => onCopy(are.example, `${subtopic.id}-letter`)}
                                        className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                      >
                                        Chép bài mẫu
                                      </button>
                                    </div>
                                    <div className="whitespace-pre-line rounded-xs border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 p-3 font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                                      <HighlightText text={are.example} query={searchQuery} />
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="flex items-baseline flex-wrap gap-1">
                                    <span className="inline-flex items-center font-bold text-[#245b86] dark:text-sky-300 bg-[#245b86]/10 dark:bg-sky-950/80 px-1.5 py-0.2 rounded-2xs shrink-0">
                                      [A · Luận điểm / Trả lời]
                                    </span>
                                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                                      <HighlightText text={are.answer} query={searchQuery} />
                                    </span>
                                    {showVietnamese && (
                                      <span className="text-muted-foreground">({are.answerVi})</span>
                                    )}
                                  </div>
                                  <div className="flex items-baseline flex-wrap gap-1">
                                    <span className="inline-flex items-center font-bold text-amber-700 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-950/80 px-1.5 py-0.2 rounded-2xs shrink-0">
                                      [R · Lý do / Giải thích]
                                    </span>
                                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                                      <HighlightText text={are.reason} query={searchQuery} />
                                    </span>
                                    {showVietnamese && (
                                      <span className="text-muted-foreground">({are.reasonVi})</span>
                                    )}
                                  </div>
                                  <div className="flex items-baseline flex-wrap gap-1 pt-1 border-t border-slate-200/60 dark:border-slate-800">
                                    <span className="inline-flex items-center font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-950/80 px-1.5 py-0.2 rounded-2xs shrink-0">
                                      [E · Ví dụ thực tế]
                                    </span>
                                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                                      <HighlightText text={are.example} query={searchQuery} />
                                    </span>
                                    {showVietnamese && are.exampleVi && (
                                      <span className="text-muted-foreground">({are.exampleVi})</span>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

// =========================================================================
// MINDMAP CANVAS NODES (WHEN USER SWITCHES TO GRAPH MODE)
// =========================================================================
function RootCard({
  node,
  registerAnchor,
}: {
  node: MindmapTopic['centerNode'];
  registerAnchor: (id: string, el: HTMLElement | null) => void;
}) {
  return (
    <div
      ref={(el) => registerAnchor('root-center', el)}
      className="relative z-20 flex flex-col items-center justify-center rounded-sm border-2 border-[#245b86] bg-[#245b86] dark:border-sky-500 dark:bg-[#1a3852] px-5 py-3.5 text-center text-white shadow-md"
    >
      <div
        ref={(el) => registerAnchor('root-left', el)}
        className="absolute left-0 top-1/2 h-1 w-1 -translate-y-1/2 opacity-0"
      />
      <div
        ref={(el) => registerAnchor('root-right', el)}
        className="absolute right-0 top-1/2 h-1 w-1 -translate-y-1/2 opacity-0"
      />
      <h2 className="text-base font-bold tracking-tight sm:text-lg">{node.title}</h2>
      <p className="mt-0.5 text-[11px] text-white/90">{node.subtitle}</p>
    </div>
  );
}

function Level1Card({
  node,
  direction,
  branchColor,
  isCollapsed,
  hasChildren,
  onToggleCollapse,
  searchQuery,
  showVietnamese,
  registerAnchor,
}: {
  node: MindmapNode;
  direction: 'left' | 'right';
  branchColor: string;
  isCollapsed: boolean;
  hasChildren: boolean;
  onToggleCollapse: () => void;
  searchQuery: string;
  showVietnamese: boolean;
  registerAnchor: (id: string, el: HTMLElement | null) => void;
}) {
  const isRight = direction === 'right';
  const isMatched = nodeMatchesQuery(node, searchQuery);

  return (
    <div
      ref={(el) => registerAnchor(node.id, el)}
      className={`group relative z-10 flex cursor-pointer items-center gap-2 rounded-sm border-2 bg-white dark:bg-slate-900 px-3.5 py-2.5 shadow-xs dark:shadow-md transition ${isRight ? 'flex-row text-left' : 'flex-row-reverse text-right'
        } ${searchQuery && !isMatched ? 'opacity-30' : 'opacity-100'}`}
      style={{ borderColor: branchColor }}
      onClick={hasChildren ? onToggleCollapse : undefined}
    >
      <div className="flex flex-col">
        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
          <HighlightText text={node.title} query={searchQuery} />
        </span>
        {showVietnamese && node.viTitle && (
          <span className="text-[11px] text-muted-foreground mt-0.5">
            <HighlightText text={node.viTitle} query={searchQuery} />
          </span>
        )}
      </div>

      {hasChildren && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse();
          }}
          className="grid h-4 w-4 shrink-0 place-items-center rounded-xs bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-foreground hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
        >
          {isCollapsed ? '+' : '−'}
        </button>
      )}
    </div>
  );
}

function UnderlinedNode({
  id,
  text,
  viText,
  direction,
  branchColor,
  hasChildren,
  isCollapsed,
  onToggleCollapse,
  onCopy,
  searchQuery,
  showVietnamese,
  registerAnchor,
}: {
  id: string;
  text: string;
  viText?: string;
  direction: 'left' | 'right';
  branchColor: string;
  hasChildren?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onCopy: (text: string) => void;
  searchQuery: string;
  showVietnamese: boolean;
  registerAnchor: (id: string, el: HTMLElement | null) => void;
}) {
  const isRight = direction === 'right';
  const isMatched =
    searchQuery &&
    (text.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (viText && viText.toLowerCase().includes(searchQuery.toLowerCase())));

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onCopy(text);
      }}
      className={`group relative inline-flex flex-col cursor-pointer max-w-[320px] sm:max-w-[380px] ${isRight ? 'items-start text-left' : 'items-end text-right'
        } ${searchQuery && !isMatched ? 'opacity-35' : 'opacity-100'}`}
    >
      <div className={`flex flex-col gap-0.5 pb-1 w-full ${isRight ? 'items-start' : 'items-end'}`}>
        <div className={`flex items-baseline gap-1.5 ${isRight ? 'flex-row' : 'flex-row-reverse'}`}>
          <span className="text-xs font-semibold text-foreground">
            <HighlightText text={text} query={searchQuery} />
          </span>

          {hasChildren && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse?.();
              }}
              className="grid h-4 w-4 shrink-0 place-items-center rounded-full text-white font-bold text-[10px] cursor-pointer"
              style={{ backgroundColor: branchColor }}
            >
              {isCollapsed ? '+' : '−'}
            </button>
          )}
        </div>

        {showVietnamese && viText && (
          <div className="text-[11px] text-muted-foreground">
            <HighlightText text={viText} query={searchQuery} />
          </div>
        )}
      </div>

      <div
        ref={(el) => registerAnchor(id, el)}
        className="h-[2px] w-full rounded-full"
        style={{ backgroundColor: branchColor }}
      />
    </div>
  );
}

function Level1BranchNode({
  node,
  direction,
  branchColor,
  collapsedMap,
  toggleCollapse,
  onCopy,
  searchQuery,
  showVietnamese,
  registerAnchor,
}: {
  node: MindmapNode;
  direction: 'left' | 'right';
  branchColor: string;
  collapsedMap: Record<string, boolean>;
  toggleCollapse: (id: string) => void;
  onCopy: (text: string) => void;
  searchQuery: string;
  showVietnamese: boolean;
  registerAnchor: (id: string, el: HTMLElement | null) => void;
}) {
  const isRight = direction === 'right';
  const isCollapsed = collapsedMap[node.id] ?? false;
  const hasChildren = !!node.children && node.children.length > 0;

  return (
    <div className={`relative flex items-center gap-12 ${isRight ? 'flex-row' : 'flex-row-reverse'}`}>
      <Level1Card
        node={node}
        direction={direction}
        branchColor={branchColor}
        isCollapsed={isCollapsed}
        hasChildren={hasChildren}
        onToggleCollapse={() => toggleCollapse(node.id)}
        searchQuery={searchQuery}
        showVietnamese={showVietnamese}
        registerAnchor={registerAnchor}
      />

      {hasChildren && !isCollapsed && (
        <div className={`flex flex-col justify-center gap-6 ${isRight ? 'items-start' : 'items-end'}`}>
          {node.children!.map((child) => {
            const childCollapsed = collapsedMap[child.id] ?? false;
            const hasItems = !!child.items && child.items.length > 0;

            return (
              <div
                key={child.id}
                className={`relative flex items-center gap-10 ${isRight ? 'flex-row' : 'flex-row-reverse'}`}
              >
                <UnderlinedNode
                  id={child.id}
                  text={child.title}
                  viText={child.viTitle}
                  direction={direction}
                  branchColor={branchColor}
                  hasChildren={hasItems}
                  isCollapsed={childCollapsed}
                  onToggleCollapse={() => toggleCollapse(child.id)}
                  onCopy={onCopy}
                  searchQuery={searchQuery}
                  showVietnamese={showVietnamese}
                  registerAnchor={registerAnchor}
                />

                {hasItems && !childCollapsed && (
                  <div className={`flex flex-col justify-center gap-3 ${isRight ? 'items-start' : 'items-end'}`}>
                    {child.items!.map((item, idx) => {
                      const itemText = typeof item === 'string' ? item : item.text;
                      const itemVi = typeof item === 'string' ? undefined : item.viText;
                      const itemId = `${child.id}-item-${idx}`;

                      return (
                        <UnderlinedNode
                          key={itemId}
                          id={itemId}
                          text={itemText}
                          viText={itemVi}
                          direction={direction}
                          branchColor={branchColor}
                          onCopy={onCopy}
                          searchQuery={searchQuery}
                          showVietnamese={showVietnamese}
                          registerAnchor={registerAnchor}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function getConnectionsForTopic(
  topic: MindmapTopic | null,
  collapsedMap: Record<string, boolean>
) {
  if (!topic) return [];
  const connections: {
    fromId: string;
    toId: string;
    dir: 'left' | 'right';
    color: string;
  }[] = [];

  for (const branch of topic.leftBranches || []) {
    const branchColor = branch.color || '#245b86';
    connections.push({
      fromId: 'root-left',
      toId: branch.id,
      dir: 'left',
      color: branchColor,
    });

    if (!collapsedMap[branch.id] && branch.children) {
      for (const child of branch.children) {
        connections.push({
          fromId: branch.id,
          toId: child.id,
          dir: 'left',
          color: branchColor,
        });

        if (!collapsedMap[child.id] && child.items) {
          child.items.forEach((_, idx) => {
            connections.push({
              fromId: child.id,
              toId: `${child.id}-item-${idx}`,
              dir: 'left',
              color: branchColor,
            });
          });
        }
      }
    }
  }

  for (const branch of topic.rightBranches || []) {
    const branchColor = branch.color || '#0284c7';
    connections.push({
      fromId: 'root-right',
      toId: branch.id,
      dir: 'right',
      color: branchColor,
    });

    if (!collapsedMap[branch.id] && branch.children) {
      for (const child of branch.children) {
        connections.push({
          fromId: branch.id,
          toId: child.id,
          dir: 'right',
          color: branchColor,
        });

        if (!collapsedMap[child.id] && child.items) {
          child.items.forEach((_, idx) => {
            connections.push({
              fromId: child.id,
              toId: `${child.id}-item-${idx}`,
              dir: 'right',
              color: branchColor,
            });
          });
        }
      }
    }
  }

  return connections;
}

// =========================================================================
// MAIN PAGE COMPONENT (UNIFIED HEADER & LAYOUT WITH /prompts & /speaking)
// =========================================================================
export default function Mindmap() {
  const [activeTopicId, setActiveTopicId] = useState<string>('work');
  const [loadedHubs, setLoadedHubs] = useState<Record<string, MindmapTopic>>({});
  const [isLoadingHub, setIsLoadingHub] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hubsList, setHubsList] = useState<HubMetadata[]>(MINDMAP_HUBS);

  const [viewMode, setViewMode] = useState<'mindmap' | 'outline' | 'trends'>('outline');
  const [showVietnamese, setShowVietnamese] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [zoom, setZoom] = useState(0.85);
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Exam trends dataset (lazy-loaded once for both Trends view and Outline badges)
  const [trendsDataset, setTrendsDataset] = useState<TrendDatasetResponse | null>(null);
  const [isLoadingTrends, setIsLoadingTrends] = useState<boolean>(true);
  const [trendsError, setTrendsError] = useState<string | null>(null);
  const [focusTrendSubtopicId, setFocusTrendSubtopicId] = useState<string | null>(null);
  const [pendingOutlineSubtopicId, setPendingOutlineSubtopicId] = useState<string | null>(null);

  // Fetch hub data on demand with client caching
  const loadHubData = useCallback(async (hubId: string) => {
    if (loadedHubs[hubId]) {
      setActiveTopicId(hubId);
      return;
    }

    setIsLoadingHub(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/mindmap?hub=${encodeURIComponent(hubId)}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const json = await res.json();
      if (!json.ok || !json.data) throw new Error(json.error || 'Failed to parse hub data');

      const normalized = normalizeTopic(json.data);
      setLoadedHubs((prev) => ({
        ...prev,
        [hubId]: normalized,
      }));
      setActiveTopicId(hubId);
    } catch (err: any) {
      console.error('Error fetching hub data:', err);
      setLoadError(err.message || 'Không thể tải dữ liệu chủ đề');
    } finally {
      setIsLoadingHub(false);
    }
  }, [loadedHubs]);

  // Initial load: parse URL/storage and fetch first hub
  useEffect(() => {
    let initialTopic = 'work';
    try {
      const params = new URLSearchParams(window.location.search);
      const urlTopic = params.get('topic');
      const urlView = params.get('view') as 'mindmap' | 'outline' | 'trends' | null;
      const storedTopic = localStorage.getItem('vstep_mindmap_active_topic');
      const validIds = MINDMAP_HUBS.map((h) => h.id);

      if (urlView === 'outline' || urlView === 'mindmap' || urlView === 'trends') {
        setViewMode(urlView);
      }

      if (urlTopic && validIds.includes(urlTopic)) {
        initialTopic = urlTopic;
      } else if (storedTopic && validIds.includes(storedTopic)) {
        initialTopic = storedTopic;
      }
    } catch {
      // Ignore storage errors
    }

    loadHubData(initialTopic);

    // Also fetch hubs metadata to ensure counts are always accurate
    fetch('/api/mindmap?action=hubs')
      .then((res) => res.json())
      .then((json) => {
        if (json.ok && Array.isArray(json.hubs)) {
          setHubsList(json.hubs);
        }
      })
      .catch(() => {});
  }, [loadHubData]);

  // Fetch exam trends dataset once on mount for both Trends view and Outline badges
  useEffect(() => {
    let cancelled = false;
    fetch('/api/mindmap/trends')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        return res.json();
      })
      .then((json: TrendDatasetResponse) => {
        if (cancelled) return;
        if (json.ok) {
          setTrendsDataset(json);
        } else {
          setTrendsError('Không thể phân tích dữ liệu xu hướng đề thi.');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Error fetching trends:', err);
        setTrendsError(err instanceof Error ? err.message : 'Lỗi tải xu hướng đề');
      })
      .finally(() => {
        if (!cancelled) setIsLoadingTrends(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const selectTopic = useCallback(
    (topicId: string) => {
      try {
        localStorage.setItem('vstep_mindmap_active_topic', topicId);
        window.history.replaceState(null, '', `?topic=${topicId}&view=${viewMode}`);
      } catch {
        // Ignore storage errors
      }
      loadHubData(topicId);
    },
    [viewMode, loadHubData]
  );

  const switchViewMode = useCallback(
    (mode: 'mindmap' | 'outline' | 'trends') => {
      setViewMode(mode);
      try {
        window.history.replaceState(null, '', `?topic=${activeTopicId}&view=${mode}`);
      } catch {
        // Ignore storage errors
      }
    },
    [activeTopicId]
  );

  const handleOpenTrends = useCallback(
    (subtopicId?: string) => {
      setFocusTrendSubtopicId(subtopicId || null);
      switchViewMode('trends');
    },
    [switchViewMode]
  );

  const handleJumpToSubtopic = useCallback(
    (hubId: string, subtopicId: string) => {
      setPendingOutlineSubtopicId(subtopicId);
      setViewMode('outline');
      try {
        localStorage.setItem('vstep_mindmap_active_topic', hubId);
        window.history.replaceState(null, '', `?topic=${hubId}&view=outline`);
      } catch {
        // Ignore storage errors
      }
      loadHubData(hubId);
    },
    [loadHubData]
  );

  const defaultTrendSummary = useMemo(() => {
    if (!trendsDataset) {
      return { subtopicMap: {} as Record<string, SubtopicTrendRow>, unclassifiedCount: 0 };
    }
    const report = computeTrendReport(
      trendsDataset.records,
      trendsDataset.subtopics,
      trendsDataset.batches,
      trendsDataset.latestExamDate,
      { skill: 'all', school: 'all', includeSeptBaseline: true, hubFilter: 'all', comparisonMode: 'latest-only' }
    );
    return {
      subtopicMap: report.subtopicMap,
      unclassifiedCount: report.unclassifiedExams.length,
    };
  }, [trendsDataset]);

  // Mindmap Canvas state
  const [paths, setPaths] = useState<PathEdge[]>([]);
  const canvasRef = useRef<HTMLDivElement>(null);
  const treeContainerRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const startPosRef = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });
  const anchorsRef = useRef<Map<string, HTMLElement>>(new Map());
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  const activeTopic = useMemo(
    () => loadedHubs[activeTopicId] || null,
    [loadedHubs, activeTopicId]
  );

  const totalTopicsCount = useMemo(
    () => hubsList.reduce((acc, h) => acc + (h.topicCount || 0), 0),
    [hubsList]
  );

  const registerAnchor = useCallback((id: string, el: HTMLElement | null) => {
    if (el) {
      anchorsRef.current.set(id, el);
    } else {
      anchorsRef.current.delete(id);
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2000);
  }, []);

  const handleCopy = useCallback(
    (text: string) => {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(text);
        showToast('Đã sao chép vào clipboard!');
      }
    },
    [showToast]
  );

  const toggleCollapse = useCallback((id: string) => {
    setCollapsedMap((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }, []);

  const expandAll = useCallback(() => setCollapsedMap({}), []);

  const collapseAll = useCallback(() => {
    if (!activeTopic) return;
    const newMap: Record<string, boolean> = {};
    const traverse = (node: MindmapNode) => {
      if (node.children && node.children.length > 0) {
        newMap[node.id] = true;
        node.children.forEach(traverse);
      }
    };
    (activeTopic.rightBranches || []).forEach(traverse);
    (activeTopic.leftBranches || []).forEach(traverse);
    setCollapsedMap(newMap);
  }, [activeTopic]);

  const centerCanvas = useCallback(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.scrollTo({
      left: Math.max(0, (canvas.scrollWidth - canvas.clientWidth) / 2),
      top: Math.max(0, (canvas.scrollHeight - canvas.clientHeight) / 2),
      behavior: 'smooth',
    });
  }, []);

  useEffect(() => {
    if (viewMode === 'mindmap') {
      const timer = setTimeout(centerCanvas, 150);
      return () => clearTimeout(timer);
    }
  }, [activeTopicId, viewMode, centerCanvas]);

  const calculatePaths = useCallback(() => {
    if (viewMode !== 'mindmap' || !treeContainerRef.current || !activeTopic) return;
    const containerRect = treeContainerRef.current.getBoundingClientRect();
    if (containerRect.width === 0 || containerRect.height === 0) return;

    const currentZoom = zoomRef.current;
    const connections = getConnectionsForTopic(activeTopic, collapsedMap);
    const newPaths: PathEdge[] = [];

    for (const conn of connections) {
      const fromEl = anchorsRef.current.get(conn.fromId);
      const toEl = anchorsRef.current.get(conn.toId);
      if (!fromEl || !toEl) continue;

      const fromRect = fromEl.getBoundingClientRect();
      const toRect = toEl.getBoundingClientRect();

      const startX =
        conn.dir === 'right'
          ? (fromRect.right - containerRect.left) / currentZoom
          : (fromRect.left - containerRect.left) / currentZoom;
      const startY = (fromRect.top + fromRect.height / 2 - containerRect.top) / currentZoom;
      const endX =
        conn.dir === 'right'
          ? (toRect.left - containerRect.left) / currentZoom
          : (toRect.right - containerRect.left) / currentZoom;
      const endY = (toRect.top + toRect.height / 2 - containerRect.top) / currentZoom;

      const dx = Math.abs(endX - startX);
      const cx1 = conn.dir === 'right' ? startX + dx * 0.5 : startX - dx * 0.5;
      const cx2 = conn.dir === 'right' ? endX - dx * 0.5 : endX + dx * 0.5;

      newPaths.push({
        id: `${conn.fromId}->${conn.toId}`,
        d: `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${cx1.toFixed(1)} ${startY.toFixed(1)}, ${cx2.toFixed(1)} ${endY.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`,
        color: conn.color,
      });
    }

    setPaths(newPaths);
  }, [activeTopic, collapsedMap, viewMode]);

  useEffect(() => {
    if (viewMode !== 'mindmap') return;
    const handleRecalc = () => requestAnimationFrame(calculatePaths);
    handleRecalc();
    const timer = setTimeout(handleRecalc, 120);

    if (treeContainerRef.current) {
      const ro = new ResizeObserver(handleRecalc);
      ro.observe(treeContainerRef.current);
      return () => {
        clearTimeout(timer);
        ro.disconnect();
      };
    }
    return () => clearTimeout(timer);
  }, [activeTopicId, collapsedMap, searchQuery, calculatePaths, zoom, viewMode, showVietnamese]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (viewMode !== 'mindmap' || e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('a')) return;
    isDraggingRef.current = true;
    startPosRef.current = {
      x: e.clientX,
      y: e.clientY,
      scrollLeft: canvasRef.current?.scrollLeft || 0,
      scrollTop: canvasRef.current?.scrollTop || 0,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || !canvasRef.current) return;
    e.preventDefault();
    canvasRef.current.scrollLeft = startPosRef.current.scrollLeft - (e.clientX - startPosRef.current.x);
    canvasRef.current.scrollTop = startPosRef.current.scrollTop - (e.clientY - startPosRef.current.y);
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  // Touch handlers for mobile pan
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (viewMode !== 'mindmap' || e.touches.length !== 1 || !canvasRef.current) return;
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('a')) return;
    const touch = e.touches[0];
    isDraggingRef.current = true;
    startPosRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      scrollLeft: canvasRef.current.scrollLeft,
      scrollTop: canvasRef.current.scrollTop,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || !canvasRef.current || e.touches.length !== 1) return;
    const touch = e.touches[0];
    canvasRef.current.scrollLeft = startPosRef.current.scrollLeft - (touch.clientX - startPosRef.current.x);
    canvasRef.current.scrollTop = startPosRef.current.scrollTop - (touch.clientY - startPosRef.current.y);
  };

  const handleTouchEnd = () => {
    isDraggingRef.current = false;
  };

  const getTopicIcon = (iconName: string) => {
    switch (iconName) {
      case 'GraduationCap':
        return <GraduationCap className="h-3.5 w-3.5 shrink-0" />;
      case 'Trees':
        return <Trees className="h-3.5 w-3.5 shrink-0" />;
      case 'HeartPulse':
        return <HeartPulse className="h-3.5 w-3.5 shrink-0" />;
      case 'Laptop':
        return <Cpu className="h-3.5 w-3.5 shrink-0" />;
      case 'Briefcase':
        return <Briefcase className="h-3.5 w-3.5 shrink-0" />;
      case 'Users':
        return <Users className="h-3.5 w-3.5 shrink-0" />;
      case 'FileText':
        return <FileText className="h-3.5 w-3.5 shrink-0" />;
      default:
        return <Lightbulb className="h-3.5 w-3.5 shrink-0" />;
    }
  };

  return (
    <div className="flex w-full max-w-full flex-col space-y-2.5 animate-fade-in pb-12 sm:pb-6 px-1.5 sm:px-3 lg:px-5 select-text">
      {/* 1. Header chuẩn dùng chung TopHeader đồng bộ với /prompts, /speaking, /writing */}
      <TopHeader
        icon={Compass}
        title={
          <>
            <span className="hidden sm:inline">VSTEP </span>Sơ Đồ Ý Tưởng
            <span className="hidden md:inline"> & Từ Vựng</span>
          </>
        }
        badge={`${totalTopicsCount} chủ đề`}
        showExamFilter={false}
      >
        {/* Bật / Tắt dịch tiếng Việt (chỉ hiện ở chế độ Văn bản & Sơ đồ) */}
        {viewMode !== 'trends' && (
          <button
            type="button"
            onClick={() => setShowVietnamese((v) => !v)}
            className={`flex h-7 items-center gap-1 rounded-xs border px-1.5 sm:px-2 text-xs font-medium transition cursor-pointer ${
              showVietnamese
                ? 'border-amber-300 bg-amber-400/25 text-amber-200 hover:bg-amber-400/35'
                : 'border-white/30 bg-white/10 text-white hover:bg-white/20'
            }`}
            title={showVietnamese ? 'Ẩn dịch tiếng Việt' : 'Hiện dịch tiếng Việt'}
          >
            {showVietnamese ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">Dịch Việt</span>
          </button>
        )}

        {/* Bộ chọn 3 chế độ xem: Trang văn bản | Sơ đồ nhánh | Xu hướng đề */}
        <div className="flex items-center rounded-xs border border-white/30 bg-white/10 p-0.5">
          <button
            type="button"
            onClick={() => switchViewMode('outline')}
            className={`flex h-6 items-center gap-1 rounded-2xs px-2 text-xs font-bold transition cursor-pointer ${
              viewMode === 'outline'
                ? 'bg-white text-[#245b86] shadow-2xs'
                : 'text-white/90 hover:bg-white/15'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Văn bản</span>
          </button>
          <button
            type="button"
            onClick={() => switchViewMode('mindmap')}
            className={`flex h-6 items-center gap-1 rounded-2xs px-2 text-xs font-bold transition cursor-pointer ${
              viewMode === 'mindmap'
                ? 'bg-white text-[#245b86] shadow-2xs'
                : 'text-white/90 hover:bg-white/15'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sơ đồ</span>
          </button>
          <button
            type="button"
            onClick={() => switchViewMode('trends')}
            className={`flex h-6 items-center gap-1 rounded-2xs px-2 text-xs font-bold transition cursor-pointer ${
              viewMode === 'trends'
                ? 'bg-amber-300 text-amber-950 shadow-2xs'
                : 'text-white/90 hover:bg-white/15'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            <span>Xu hướng</span>
          </button>
        </div>
      </TopHeader>

      {/* Thông báo lỗi nếu có */}
      {loadError && (
        <div className="rounded-sm border border-rose-300 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-200">
          <p className="font-bold">Lỗi tải dữ liệu:</p>
          <p>{loadError}</p>
        </div>
      )}

      {/* 2. Main Content: 2-Column Outline View (Default) OR Exam Trends OR Mindmap Canvas */}
      {viewMode === 'trends' ? (
        <ExamTrendsView
          key={focusTrendSubtopicId || 'trends-default'}
          dataset={trendsDataset}
          isLoading={isLoadingTrends}
          error={trendsError}
          initialFocusSubtopicId={focusTrendSubtopicId}
          onClearFocusSubtopic={() => setFocusTrendSubtopicId(null)}
          onJumpToSubtopic={handleJumpToSubtopic}
        />
      ) : viewMode === 'outline' ? (
        <OutlineDocumentView
          hubs={hubsList}
          activeTopicId={activeTopicId}
          activeTopic={activeTopic}
          isLoading={isLoadingHub}
          onSelectTopic={selectTopic}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          showVietnamese={showVietnamese}
          onCopy={handleCopy}
          getTopicIcon={getTopicIcon}
          subtopicTrendMap={defaultTrendSummary.subtopicMap}
          unclassifiedCount={defaultTrendSummary.unclassifiedCount}
          onOpenTrends={handleOpenTrends}
          externalSubtopicId={pendingOutlineSubtopicId}
          onClearExternalSubtopic={() => setPendingOutlineSubtopicId(null)}
        />
      ) : (
        <div className="space-y-2.5">
          {/* Mindmap Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 sm:px-3 py-2 shadow-xs">
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {hubsList.map((t) => {
                const active = t.id === activeTopicId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectTopic(t.id)}
                    className={`flex h-7 shrink-0 items-center gap-1.5 rounded-xs px-2 sm:px-2.5 text-xs font-bold transition cursor-pointer ${
                      active
                        ? 'bg-[#245b86] text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-foreground'
                    }`}
                  >
                    {getTopicIcon(t.icon)}
                    <span className="whitespace-nowrap">{t.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
                className="grid h-7 w-7 place-items-center rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:text-foreground cursor-pointer"
                title="Thu nhỏ"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(0.85)}
                className="px-2 text-xs font-bold text-foreground cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
                className="grid h-7 w-7 place-items-center rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:text-foreground cursor-pointer"
                title="Phóng to"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={centerCanvas}
                className="grid h-7 w-7 place-items-center rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:text-foreground cursor-pointer"
                title="Căn giữa"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={Object.keys(collapsedMap).length > 0 ? expandAll : collapseAll}
                className="flex h-7 items-center gap-1 rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-foreground cursor-pointer"
              >
                <FolderTree className="h-3.5 w-3.5" />
                <span>{Object.keys(collapsedMap).length > 0 ? 'Mở rộng' : 'Thu gọn'}</span>
              </button>
            </div>
          </div>

          {/* Mindmap Canvas */}
          <div
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="relative h-[calc(100dvh-10rem)] min-h-[380px] w-full cursor-grab overflow-auto rounded-sm border border-slate-200/90 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 active:cursor-grabbing [background-image:radial-gradient(circle_at_1px_1px,#cbd5e1_1px,transparent_0)] dark:[background-image:radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.12)_1px,transparent_0)] [background-size:24px_24px]"
          >
            {isLoadingHub || !activeTopic ? (
              <div className="flex h-full min-h-[360px] w-full flex-col items-center justify-center space-y-3">
                <LoaderCircle className="h-8 w-8 animate-spin text-[#245b86] dark:text-sky-400" />
                <p className="text-sm font-bold text-foreground">Đang tải sơ đồ ý tưởng...</p>
                <p className="text-xs text-muted-foreground">Vui lòng chờ giây lát trong khi nạp dữ liệu chủ đề.</p>
              </div>
            ) : (
              <div
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: 'center center',
                  transition: 'transform 0.15s ease-out',
                }}
                className="inline-flex min-h-full min-w-full items-center justify-center p-16"
              >
                <div
                  ref={treeContainerRef}
                  className="relative inline-flex items-center justify-center min-w-max p-16 gap-16"
                >
                  <svg className="absolute inset-0 pointer-events-none w-full h-full overflow-visible z-0">
                    {paths.map((p) => (
                      <path
                        key={p.id}
                        d={p.d}
                        stroke={p.color}
                        strokeWidth={2}
                        fill="none"
                        strokeLinecap="round"
                      />
                    ))}
                  </svg>

                  <div className="relative z-10 flex flex-col justify-center gap-12 items-end">
                    {activeTopic.leftBranches.map((branch) => (
                      <Level1BranchNode
                        key={branch.id}
                        node={branch}
                        direction="left"
                        branchColor={branch.color || '#245b86'}
                        collapsedMap={collapsedMap}
                        toggleCollapse={toggleCollapse}
                        onCopy={handleCopy}
                        searchQuery={searchQuery}
                        showVietnamese={showVietnamese}
                        registerAnchor={registerAnchor}
                      />
                    ))}
                  </div>

                  <div className="relative z-20 shrink-0">
                    <RootCard node={activeTopic.centerNode} registerAnchor={registerAnchor} />
                  </div>

                  <div className="relative z-10 flex flex-col justify-center gap-12 items-start">
                    {activeTopic.rightBranches.map((branch) => (
                      <Level1BranchNode
                        key={branch.id}
                        node={branch}
                        direction="right"
                        branchColor={branch.color || '#0284c7'}
                        collapsedMap={collapsedMap}
                        toggleCollapse={toggleCollapse}
                        onCopy={handleCopy}
                        searchQuery={searchQuery}
                        showVietnamese={showVietnamese}
                        registerAnchor={registerAnchor}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex items-center gap-1.5 rounded-xs border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 px-2.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 shadow-2xs">
              <Move className="h-3.5 w-3.5 text-[#245b86] dark:text-sky-400" />
              <span>Kéo chuột hoặc vuốt để di chuyển • Bấm vào câu để chép</span>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-12 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-sm border border-[#245b86] dark:border-slate-700 bg-[#245b86] dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-white shadow-lg">
          <Check className="h-3.5 w-3.5 text-emerald-300" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
