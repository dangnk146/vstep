'use client';

import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Lightbulb,
  LoaderCircle,
  Mic,
  PenLine,
  PenTool,
  Square,
  Trash2,
} from 'lucide-react';
import {
  toPromptEditorHtml,
  toReadablePromptText,
  type ExamPrompt,
} from '@/utils/examPrompts';
import type { ExamHint } from '@/types/examHint';
import { fetchExamHintById } from '@/lib/examApi';
import { ExamHintContent } from '@/components/ExamHintContent';
import { useSpeakingAudio } from '@/app/speaking/hooks/useSpeakingAudio';
import {
  ACTIVE_EXAM_KEY,
  ACTIVE_PART_KEY,
  CUSTOM_EXAM_KEY,
  type SpeakingPart,
} from '@/app/speaking/types';
import type { FullTestSet } from '../fullTestUtils';

interface FullTestDetailProps {
  test: FullTestSet;
}

const WRITING_DRAFT_BY_ID_PREFIX = 'vstep_writing_draft_by_id_';
const SPEAKING_NOTE_BY_ID_PREFIX = 'vstep_speaking_note_by_id_';
const QUICK_OPEN_PREFIX = 'vstep_fulltest_quick_open_';

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function readStoredOpenState(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(`${QUICK_OPEN_PREFIX}${key}`) === '1';
  } catch {
    return false;
  }
}

function writeStoredOpenState(key: string, isOpen: boolean) {
  if (typeof window === 'undefined') return;
  try {
    if (isOpen) {
      localStorage.setItem(`${QUICK_OPEN_PREFIX}${key}`, '1');
    } else {
      localStorage.removeItem(`${QUICK_OPEN_PREFIX}${key}`);
    }
  } catch { }
}

function HintToggle({
  prompt,
  isOpen,
  isLoading,
  onToggle,
}: {
  prompt: ExamPrompt;
  isOpen: boolean;
  isLoading: boolean;
  onToggle: () => void;
}) {
  if (!prompt.hint && !prompt.hasHint) return null;

  return (
    <button
      type="button"
      onClick={onToggle}
      className={`inline-flex items-center gap-1 rounded-xs border px-2 py-0.5 text-[11px] font-bold transition whitespace-nowrap cursor-pointer shrink-0 ${isOpen
          ? 'border-amber-400/70 bg-amber-500/15 text-amber-800 dark:text-amber-300'
          : 'border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted'
        }`}
    >
      {isLoading ? (
        <LoaderCircle className="h-3 w-3 animate-spin text-amber-500 shrink-0" />
      ) : (
        <Lightbulb className="h-3 w-3 text-amber-500 shrink-0" />
      )}
      <span>
        {isOpen ? (
          <>
            Ẩn<span className="hidden sm:inline"> gợi ý</span>
          </>
        ) : (
          <>
            Gợi ý<span className="hidden sm:inline"> B2</span>
          </>
        )}
      </span>
      {isOpen ? <ChevronUp className="h-3 w-3 shrink-0" /> : <ChevronDown className="h-3 w-3 shrink-0" />}
    </button>
  );
}

function HintPanel({
  isOpen,
  isLoading,
  hint,
}: {
  isOpen: boolean;
  isLoading: boolean;
  hint: ExamHint | null;
}) {
  if (!isOpen) return null;

  return (
    <div className="mt-2.5 rounded-sm border border-amber-300/60 dark:border-amber-700/50 bg-amber-50/40 dark:bg-amber-950/15 p-3">
      {isLoading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <LoaderCircle className="h-3.5 w-3.5 animate-spin text-amber-500" />
          <span>Đang tải gợi ý B2...</span>
        </div>
      ) : hint ? (
        <ExamHintContent hint={hint} />
      ) : (
        <p className="text-xs text-muted-foreground">Chưa có gợi ý cho phần này.</p>
      )}
    </div>
  );
}

/**
 * Inline Writing Quick Practice box synced 2-way with /writing localStorage drafts.
 */
function WritingQuickPractice({
  prompt,
  task,
  isOpen,
}: {
  prompt: ExamPrompt;
  task: 'task1' | 'task2';
  isOpen: boolean;
}) {
  const minWords = task === 'task1' ? 120 : 250;
  const storageKey = `${WRITING_DRAFT_BY_ID_PREFIX}${prompt.id}`;
  const sharedTaskKey = `vstep_writing_draft_${task}`;

  const [text, setText] = useState('');

  useEffect(() => {
    try {
      const perPrompt = localStorage.getItem(storageKey);
      if (perPrompt !== null) {
        setText(perPrompt);
        return;
      }
      // Fallback: if /writing currently holds this exact prompt, hydrate from its shared draft
      const rawBank = sessionStorage.getItem('vstep_bank_writing_prompt');
      if (rawBank) {
        const parsed = JSON.parse(rawBank) as { id?: string };
        if (parsed.id === prompt.id) {
          const shared = localStorage.getItem(sharedTaskKey);
          if (shared) {
            setText(shared);
            return;
          }
        }
      }
      setText('');
    } catch {
      setText('');
    }
  }, [prompt.id, storageKey, sharedTaskKey]);

  if (!isOpen) return null;

  const wordCount = countWords(text);
  const reachedMin = wordCount >= minWords;

  const handleChange = (value: string) => {
    setText(value);
    try {
      localStorage.setItem(storageKey, value);
      localStorage.setItem(sharedTaskKey, value);
      sessionStorage.setItem(
        'vstep_bank_writing_prompt',
        JSON.stringify({
          id: prompt.id,
          title: prompt.title,
          content: toReadablePromptText(prompt.content),
          task,
        }),
      );
    } catch { }
  };

  const handleClear = () => {
    setText('');
    try {
      localStorage.removeItem(storageKey);
      localStorage.removeItem(sharedTaskKey);
    } catch { }
  };

  return (
    <div className="hidden sm:block mt-2.5 rounded-sm border border-[#245b86]/35 bg-background/80 p-2.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-[#245b86] dark:text-sky-400">
          Làm nhanh {task === 'task1' ? 'Task 1' : 'Task 2'} (tự động lưu & đồng bộ tab Writing)
        </span>
        <div className="flex items-center gap-2">
          <span
            className={`font-extrabold ${reachedMin
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-muted-foreground'
              }`}
          >
            {wordCount} / {minWords}+ từ
          </span>
          {text.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 text-[10px] font-bold text-red-600 hover:bg-red-500/10 cursor-pointer"
              title="Xóa bài nháp"
            >
              <Trash2 className="h-3 w-3" />
              <span>Xóa</span>
            </button>
          )}
        </div>
      </div>

      <textarea
        value={text}
        onChange={(e) => handleChange(e.target.value)}
        rows={task === 'task1' ? 6 : 9}
        placeholder={
          task === 'task1'
            ? 'Gõ bài viết Email / Letter...'
            : 'Gõ bài Essay...'
        }
        className="w-full resize-y rounded-xs border border-border bg-card p-2.5 text-[13.5px] leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-[#245b86] focus:outline-none"
      />
    </div>
  );
}

/**
 * Inline Speaking Quick Practice box reusing /speaking's exact IndexedDB audio storage
 * plus persistent outline notes in localStorage.
 */
function SpeakingQuickPractice({
  part,
  prompts,
  noteId,
  isOpen,
}: {
  part: SpeakingPart;
  prompts: ExamPrompt[];
  noteId: string;
  isOpen: boolean;
}) {
  const noteKey = `${SPEAKING_NOTE_BY_ID_PREFIX}${noteId}`;
  const [notes, setNotes] = useState('');

  const {
    recorderStatus,
    recorderError,
    audioUrl,
    waveformLevels,
    audioRef,
    startRecording,
    stopMedia,
    clearRecording,
  } = useSpeakingAudio(part);

  useEffect(() => {
    try {
      setNotes(localStorage.getItem(noteKey) || '');
    } catch {
      setNotes('');
    }
  }, [noteKey]);

  if (!isOpen) return null;

  const isRecording = recorderStatus === 'recording';
  const isRequesting = recorderStatus === 'requesting';

  const syncPromptToSpeakingTab = () => {
    if (prompts.length === 0) return;
    try {
      const html =
        prompts.length === 1
          ? toPromptEditorHtml(prompts[0])
          : prompts
            .map(
              (p, idx) =>
                `<div class="speaking-part1-topic"><div style="font-size:13px;font-weight:800;color:#2563eb;margin-bottom:6px;">TOPIC ${idx + 1}</div>${toPromptEditorHtml(p)}</div>`,
            )
            .join('<hr style="margin:18px 0;border:none;border-top:1px dashed var(--border,#cbd5e1);" />');
      localStorage.setItem(CUSTOM_EXAM_KEY, html);
      localStorage.setItem(ACTIVE_EXAM_KEY, prompts.map((p) => p.id).join(','));
      localStorage.setItem(ACTIVE_PART_KEY, part);
    } catch { }
  };

  const handleToggleRecord = async () => {
    if (isRecording) {
      stopMedia(false);
    } else {
      syncPromptToSpeakingTab();
      await startRecording();
    }
  };

  const handleNotesChange = (value: string) => {
    setNotes(value);
    try {
      localStorage.setItem(noteKey, value);
    } catch { }
  };

  const partTitle =
    part === 'part1' ? 'Part 1' : part === 'part2' ? 'Part 2' : 'Part 3';

  return (
    <div className="hidden sm:block mt-2.5 rounded-sm border border-emerald-500/35 bg-background/80 p-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
          Luyện nhanh Speaking {partTitle} (ghi âm đồng bộ tab Speaking)
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isRequesting}
            onClick={handleToggleRecord}
            className={`inline-flex items-center gap-1.5 rounded-xs px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${isRecording
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60'
              }`}
          >
            {isRecording ? (
              <>
                <Square className="h-3 w-3 fill-current" />
                <span>Dừng ghi âm</span>
              </>
            ) : (
              <>
                <Mic className="h-3 w-3" />
                <span>{isRequesting ? 'Đang mở mic...' : audioUrl ? 'Ghi âm lại' : 'Ghi âm'}</span>
              </>
            )}
          </button>

          {audioUrl && !isRecording && (
            <button
              type="button"
              onClick={() => void clearRecording()}
              className="inline-flex items-center gap-1 rounded-xs border border-border px-2 py-1 text-[11px] font-bold text-red-600 hover:bg-red-500/10 cursor-pointer"
              title="Xóa bản ghi âm"
            >
              <Trash2 className="h-3 w-3" />
              <span>Xóa</span>
            </button>
          )}
        </div>
      </div>

      {isRecording && (
        <div className="flex h-7 items-end gap-0.5 rounded-xs bg-emerald-950/10 dark:bg-emerald-950/30 px-2 py-1">
          {waveformLevels.map((level, idx) => (
            <span
              key={idx}
              className="flex-1 rounded-xs bg-emerald-500 transition-all duration-75"
              style={{ height: `${Math.max(15, Math.round(level * 100))}%` }}
            />
          ))}
        </div>
      )}

      {recorderError && (
        <p className="text-[11px] font-semibold text-red-600">{recorderError}</p>
      )}

      {audioUrl && !isRecording && (
        <audio
          ref={audioRef}
          src={audioUrl}
          controls
          className="h-8 w-full"
        />
      )}

      <textarea
        value={notes}
        onChange={(e) => handleNotesChange(e.target.value)}
        rows={3}
        placeholder="Ghi chú nhanh keywords / dàn ý nói (tự động lưu khi reload trang)..."
        className="w-full resize-y rounded-xs border border-border bg-card p-2 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-emerald-600 focus:outline-none"
      />
    </div>
  );
}

export function FullTestDetail({ test }: FullTestDetailProps) {
  const [openHintIds, setOpenHintIds] = useState<Record<string, boolean>>({});
  const [loadedHints, setLoadedHints] = useState<Record<string, ExamHint | null>>({});
  const [loadingHintIds, setLoadingHintIds] = useState<Record<string, boolean>>({});
  const [openQuickKeys, setOpenQuickKeys] = useState<Record<string, boolean>>({});

  // Hydrate persisted Quick Practice open state so reloading keeps active textboxes open
  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const p of [...test.writingTask1, ...test.writingTask2]) {
      const k = `w-${p.id}`;
      if (readStoredOpenState(k)) next[k] = true;
    }
    const sp1Key = `s1-${test.slug}`;
    if (readStoredOpenState(sp1Key)) next[sp1Key] = true;
    for (const p of test.speakingPart2) {
      const k = `s2-${p.id}`;
      if (readStoredOpenState(k)) next[k] = true;
    }
    for (const p of test.speakingPart3) {
      const k = `s3-${p.id}`;
      if (readStoredOpenState(k)) next[k] = true;
    }
    setOpenQuickKeys(next);
  }, [test]);

  const toggleQuickPractice = (key: string) => {
    setOpenQuickKeys((prev) => {
      const nextOpen = !prev[key];
      writeStoredOpenState(key, nextOpen);
      return { ...prev, [key]: nextOpen };
    });
  };

  const toggleHint = async (prompt: ExamPrompt) => {
    const id = prompt.id;
    const willOpen = !openHintIds[id];
    setOpenHintIds((prev) => ({ ...prev, [id]: willOpen }));

    if (willOpen && !prompt.hint && !(id in loadedHints) && !loadingHintIds[id]) {
      setLoadingHintIds((prev) => ({ ...prev, [id]: true }));
      const hint = await fetchExamHintById(id);
      setLoadedHints((prev) => ({ ...prev, [id]: hint }));
      setLoadingHintIds((prev) => ({ ...prev, [id]: false }));
    }
  };

  const hasWriting = test.writingTask1.length > 0 || test.writingTask2.length > 0;
  const hasSpeakingP1P2 = test.speakingPart1.length > 0 || test.speakingPart2.length > 0;
  const hasSpeaking = hasSpeakingP1P2 || test.speakingPart3.length > 0;

  const sp1QuickKey = `s1-${test.slug}`;

  return (
    <article className="space-y-3 sm:space-y-4 pb-8">
      {/* Compact Exam Title Header Card */}
      <header className="rounded-sm border border-border bg-card px-3.5 sm:px-5 py-2.5 sm:py-3 shadow-xs space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          {test.isNew && (
            <span className="rounded-xs bg-gradient-to-r from-pink-500 to-rose-500 px-1.5 py-0.5 text-[10px] font-black text-white uppercase tracking-wider">
              NEW
            </span>
          )}
          <span className="rounded-xs bg-[#245b86] px-2 py-0.5 text-[11px] font-bold text-white">
            {test.school}
          </span>
          {test.batch && (
            <span className="rounded-xs bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
              Đợt {test.batch}
            </span>
          )}
        </div>
        <h1 className="text-[15px] sm:text-lg font-extrabold text-foreground leading-snug">
          {test.group}
        </h1>
      </header>

      {/* CARD 1: WRITING (Task 1 & Task 2) */}
      {hasWriting && (
        <section className="rounded-sm border border-border bg-card shadow-xs overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border bg-[#245b86]/8 px-3.5 sm:px-5 py-2 sm:py-2.5">
            <PenTool className="h-4 w-4 text-[#245b86] dark:text-sky-400" />
            <h2 className="text-xs font-black uppercase tracking-wider text-foreground">
              Writing
            </h2>
          </div>

          <div className="px-3.5 sm:px-5 py-3.5 sm:py-4 space-y-4 sm:space-y-5 divide-y divide-border/60">
            {/* Writing Task 1 */}
            {test.writingTask1.length > 0 ? (
              test.writingTask1.map((prompt) => {
                const quickKey = `w-${prompt.id}`;
                const isQuickOpen = Boolean(openQuickKeys[quickKey]);
                const isHintOpen = Boolean(openHintIds[prompt.id]);
                const isLoadingHint = Boolean(loadingHintIds[prompt.id]);
                const effectiveHint = prompt.hint ?? loadedHints[prompt.id] ?? null;

                return (
                  <div key={prompt.id} className="space-y-1.5 first:pt-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#245b86] dark:text-sky-400">
                        Writing Task 1
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleQuickPractice(quickKey)}
                          className={`hidden sm:inline-flex items-center gap-1 rounded-xs border px-2 py-0.5 text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${isQuickOpen
                              ? 'border-[#245b86] bg-[#245b86] text-white'
                              : 'border-[#245b86]/40 bg-[#245b86]/10 text-[#245b86] dark:text-sky-300 hover:bg-[#245b86]/20'
                            }`}
                        >
                          <PenLine className="h-3 w-3" />
                          <span>{isQuickOpen ? 'Ẩn khung gõ' : 'Làm nhanh'}</span>
                        </button>
                        <HintToggle
                          prompt={prompt}
                          isOpen={isHintOpen}
                          isLoading={isLoadingHint}
                          onToggle={() => toggleHint(prompt)}
                        />
                      </div>
                    </div>

                    <h3 className="text-[14px] font-bold text-foreground leading-snug">
                      {prompt.title}
                    </h3>

                    <div className="text-[14px] leading-relaxed text-foreground/95 whitespace-pre-line font-sans">
                      {toReadablePromptText(prompt.content)}
                    </div>

                    <WritingQuickPractice
                      prompt={prompt}
                      task="task1"
                      isOpen={isQuickOpen}
                    />
                    <HintPanel
                      isOpen={isHintOpen}
                      isLoading={isLoadingHint}
                      hint={effectiveHint}
                    />
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-muted-foreground italic">
                Writing Task 1: Người review không nhớ phần này.
              </p>
            )}

            {/* Writing Task 2 */}
            {test.writingTask2.length > 0 ? (
              test.writingTask2.map((prompt) => {
                const quickKey = `w-${prompt.id}`;
                const isQuickOpen = Boolean(openQuickKeys[quickKey]);
                const isHintOpen = Boolean(openHintIds[prompt.id]);
                const isLoadingHint = Boolean(loadingHintIds[prompt.id]);
                const effectiveHint = prompt.hint ?? loadedHints[prompt.id] ?? null;

                return (
                  <div key={prompt.id} className="pt-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#245b86] dark:text-sky-400">
                        Writing Task 2
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleQuickPractice(quickKey)}
                          className={`hidden sm:inline-flex items-center gap-1 rounded-xs border px-2 py-0.5 text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${isQuickOpen
                              ? 'border-[#245b86] bg-[#245b86] text-white'
                              : 'border-[#245b86]/40 bg-[#245b86]/10 text-[#245b86] dark:text-sky-300 hover:bg-[#245b86]/20'
                            }`}
                        >
                          <PenLine className="h-3 w-3" />
                          <span>{isQuickOpen ? 'Ẩn khung gõ' : 'Làm nhanh'}</span>
                        </button>
                        <HintToggle
                          prompt={prompt}
                          isOpen={isHintOpen}
                          isLoading={isLoadingHint}
                          onToggle={() => toggleHint(prompt)}
                        />
                      </div>
                    </div>

                    <h3 className="text-[14px] font-bold text-foreground leading-snug">
                      {prompt.title}
                    </h3>

                    <div className="text-[14px] leading-relaxed text-foreground/95 whitespace-pre-line font-sans">
                      {toReadablePromptText(prompt.content)}
                    </div>

                    <WritingQuickPractice
                      prompt={prompt}
                      task="task2"
                      isOpen={isQuickOpen}
                    />
                    <HintPanel
                      isOpen={isHintOpen}
                      isLoading={isLoadingHint}
                      hint={effectiveHint}
                    />
                  </div>
                );
              })
            ) : (
              <p className="pt-4 text-xs text-muted-foreground italic">
                Writing Task 2: Người review không nhớ phần này.
              </p>
            )}
          </div>
        </section>
      )}

      {/* CARD 2: SPEAKING (separated by background gap; Part 1 & Part 2 grouped closely, then Part 3) */}
      {hasSpeaking && (
        <section className="rounded-sm border border-border bg-card shadow-xs overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border bg-emerald-600/10 px-3.5 sm:px-5 py-2 sm:py-2.5">
            <Mic className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-xs font-black uppercase tracking-wider text-foreground">
              Speaking
            </h2>
          </div>

          <div className="px-3.5 sm:px-5 py-3.5 sm:py-4 space-y-4 sm:space-y-5 divide-y divide-border/60">
            {/* Speaking Part 1 & Part 2 combined closely */}
            {hasSpeakingP1P2 && (
              <div className="space-y-4">
                {test.speakingPart1.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        Speaking Part 1
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleQuickPractice(sp1QuickKey)}
                        className={`hidden sm:inline-flex items-center gap-1 rounded-xs border px-2 py-0.5 text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${openQuickKeys[sp1QuickKey]
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/20'
                          }`}
                      >
                        <Mic className="h-3 w-3" />
                        <span>{openQuickKeys[sp1QuickKey] ? 'Ẩn khung nói' : 'Làm nhanh'}</span>
                      </button>
                    </div>

                    <div className="space-y-3">
                      {test.speakingPart1.map((prompt, idx) => {
                        const effectiveHint = prompt.hint ?? loadedHints[prompt.id] ?? null;
                        const isOpen = Boolean(openHintIds[prompt.id]);
                        const isLoading = Boolean(loadingHintIds[prompt.id]);
                        return (
                          <div key={prompt.id} className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="min-w-0 flex-1 text-[14px] font-bold text-foreground leading-snug">
                                {test.speakingPart1.length > 1
                                  ? `${idx + 1}. ${prompt.title}`
                                  : prompt.title}
                              </h3>
                              <HintToggle
                                prompt={prompt}
                                isOpen={isOpen}
                                isLoading={isLoading}
                                onToggle={() => toggleHint(prompt)}
                              />
                            </div>
                            <div className="text-[14px] leading-relaxed text-foreground/95 whitespace-pre-line font-sans pl-2.5 border-l-2 border-emerald-500/35">
                              {toReadablePromptText(prompt.content)}
                            </div>
                            <HintPanel
                              isOpen={isOpen}
                              isLoading={isLoading}
                              hint={effectiveHint}
                            />
                          </div>
                        );
                      })}
                    </div>

                    <SpeakingQuickPractice
                      part="part1"
                      prompts={test.speakingPart1}
                      noteId={sp1QuickKey}
                      isOpen={Boolean(openQuickKeys[sp1QuickKey])}
                    />
                  </div>
                )}

                {test.speakingPart2.length > 0 && (
                  <div className="pt-2 space-y-3">
                    {test.speakingPart2.map((prompt) => {
                      const quickKey = `s2-${prompt.id}`;
                      const isQuickOpen = Boolean(openQuickKeys[quickKey]);
                      const isHintOpen = Boolean(openHintIds[prompt.id]);
                      const isLoadingHint = Boolean(loadingHintIds[prompt.id]);
                      const effectiveHint = prompt.hint ?? loadedHints[prompt.id] ?? null;

                      return (
                        <div key={prompt.id} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                              Speaking Part 2
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleQuickPractice(quickKey)}
                                className={`hidden sm:inline-flex items-center gap-1 rounded-xs border px-2 py-0.5 text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${isQuickOpen
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/20'
                                  }`}
                              >
                                <Mic className="h-3 w-3" />
                                <span>{isQuickOpen ? 'Ẩn khung nói' : 'Làm nhanh'}</span>
                              </button>
                              <HintToggle
                                prompt={prompt}
                                isOpen={isHintOpen}
                                isLoading={isLoadingHint}
                                onToggle={() => toggleHint(prompt)}
                              />
                            </div>
                          </div>

                          <h3 className="text-[14px] font-bold text-foreground leading-snug">
                            {prompt.title}
                          </h3>

                          <div className="text-[14px] leading-relaxed text-foreground/95 whitespace-pre-line font-sans">
                            {toReadablePromptText(prompt.content)}
                          </div>

                          <SpeakingQuickPractice
                            part="part2"
                            prompts={[prompt]}
                            noteId={quickKey}
                            isOpen={isQuickOpen}
                          />
                          <HintPanel
                            isOpen={isHintOpen}
                            isLoading={isLoadingHint}
                            hint={effectiveHint}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Speaking Part 3 */}
            {test.speakingPart3.length > 0 ? (
              <div className="pt-4 space-y-3">
                {test.speakingPart3.map((prompt) => {
                  const quickKey = `s3-${prompt.id}`;
                  const isQuickOpen = Boolean(openQuickKeys[quickKey]);
                  const isHintOpen = Boolean(openHintIds[prompt.id]);
                  const isLoadingHint = Boolean(loadingHintIds[prompt.id]);
                  const effectiveHint = prompt.hint ?? loadedHints[prompt.id] ?? null;

                  return (
                    <div key={prompt.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          Speaking Part 3
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleQuickPractice(quickKey)}
                            className={`hidden sm:inline-flex items-center gap-1 rounded-xs border px-2 py-0.5 text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${isQuickOpen
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/20'
                              }`}
                          >
                            <Mic className="h-3 w-3" />
                            <span>{isQuickOpen ? 'Ẩn khung nói' : 'Làm nhanh'}</span>
                          </button>
                          <HintToggle
                            prompt={prompt}
                            isOpen={isHintOpen}
                            isLoading={isLoadingHint}
                            onToggle={() => toggleHint(prompt)}
                          />
                        </div>
                      </div>

                      <h3 className="text-[14px] font-bold text-foreground leading-snug">
                        {prompt.title}
                      </h3>

                      <div className="text-[14px] leading-relaxed text-foreground/95 whitespace-pre-line font-sans">
                        {toReadablePromptText(prompt.content)}
                      </div>

                      <SpeakingQuickPractice
                        part="part3"
                        prompts={[prompt]}
                        noteId={quickKey}
                        isOpen={isQuickOpen}
                      />
                      <HintPanel
                        isOpen={isHintOpen}
                        isLoading={isLoadingHint}
                        hint={effectiveHint}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="pt-4 text-xs text-muted-foreground italic">
                Speaking Part 3: Người review không nhớ phần này.
              </p>
            )}
          </div>
        </section>
      )}
    </article>
  );
}
