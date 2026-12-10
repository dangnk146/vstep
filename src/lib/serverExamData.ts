import fs from 'fs';
import path from 'path';
import { isExamHint, type ExamHint } from '@/types/examHint';
import { toExamPrompt, type ExamPrompt } from '@/utils/examPrompts';

export type ServerExamFileEntry = {
  school: string;
  batch: string;
  file: string;
  count: number;
};

export type ServerExamIndex = {
  schools: string[];
  batches: string[];
  speaking: ServerExamFileEntry[];
  writing: ServerExamFileEntry[];
  listening: { file: string; totalVideos?: number };
  reading: { file: string; totalTests?: number };
};

export type CompactRawExam = {
  id: string;
  skill: 'speaking' | 'writing';
  part: string;
  title: string;
  content: string;
  group?: string;
  school?: string;
  batch?: string;
  isNew?: boolean;
  addedAt?: string;
  hint?: ExamHint;
  hasHint?: boolean;
};

interface ExamDataCache {
  indexMtimeMs: number;
  index: ServerExamIndex;
  rawItems: CompactRawExam[];
  promptsWithHints: ExamPrompt[];
  promptsLite: ExamPrompt[];
  hintsById: Map<string, ExamHint>;
}

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
const INDEX_PATH = path.join(DATA_DIR, 'index.json');

let memoryCache: ExamDataCache | null = null;

function loadExamDataCache(): ExamDataCache {
  const isProd = process.env.NODE_ENV === 'production';

  if (memoryCache) {
    if (isProd) return memoryCache;
    try {
      const stat = fs.statSync(INDEX_PATH);
      if (stat.mtimeMs === memoryCache.indexMtimeMs) {
        return memoryCache;
      }
    } catch {
      return memoryCache;
    }
  }

  let indexMtimeMs = 0;
  try {
    indexMtimeMs = fs.statSync(INDEX_PATH).mtimeMs;
  } catch {
    indexMtimeMs = 0;
  }

  const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8')) as ServerExamIndex;

  const rawItems: CompactRawExam[] = [];
  const promptsWithHints: ExamPrompt[] = [];
  const promptsLite: ExamPrompt[] = [];
  const hintsById = new Map<string, ExamHint>();

  const loadSkillEntries = (
    skill: 'speaking' | 'writing',
    entries: ServerExamFileEntry[] | undefined,
  ) => {
    if (!Array.isArray(entries)) return;
    for (const entry of entries) {
      const fp = path.join(DATA_DIR, entry.file);
      if (!fs.existsSync(fp)) continue;
      try {
        const list = JSON.parse(fs.readFileSync(fp, 'utf8')) as Record<string, unknown>[];
        if (!Array.isArray(list)) continue;
        for (const item of list) {
          const id = typeof item.id === 'string' ? item.id.trim() : '';
          const part = typeof item.part === 'string' ? item.part.trim() : '';
          const title = typeof item.title === 'string' ? item.title : '';
          const content = typeof item.content === 'string' ? item.content : '';
          if (!id || !part) continue;

          const validHint = isExamHint(item.hint) ? item.hint : undefined;
          if (validHint) {
            hintsById.set(id, validHint);
          }

          const compact: CompactRawExam = {
            id,
            skill,
            part,
            title,
            content,
            group: typeof item.group === 'string' ? item.group : undefined,
            school: typeof item.school === 'string' ? item.school : entry.school,
            batch: typeof item.batch === 'string' ? item.batch : entry.batch,
            isNew: Boolean(item.isNew) || undefined,
            addedAt: typeof item.addedAt === 'string' ? item.addedAt : undefined,
            hint: validHint,
            hasHint: Boolean(validHint) || undefined,
          };

          rawItems.push(compact);

          const fullPrompt = toExamPrompt(compact);
          if (fullPrompt) {
            promptsWithHints.push(fullPrompt);
            if (validHint) {
              const { hint: _omitted, ...liteRest } = fullPrompt;
              promptsLite.push({ ...liteRest, hasHint: true });
            } else {
              promptsLite.push(fullPrompt);
            }
          }
        }
      } catch (err) {
        console.error(`Failed to parse ${entry.file}:`, err);
      }
    }
  };

  loadSkillEntries('speaking', index.speaking);
  loadSkillEntries('writing', index.writing);

  memoryCache = {
    indexMtimeMs,
    index,
    rawItems,
    promptsWithHints,
    promptsLite,
    hintsById,
  };

  return memoryCache;
}

export function getServerExamIndex(): ServerExamIndex {
  return loadExamDataCache().index;
}

export function getServerExamOptions(): { schools: string[]; batches: string[] } {
  const { index } = loadExamDataCache();
  return {
    schools: index.schools || [],
    batches: index.batches || [],
  };
}

export function getServerExamPrompts(options?: { includeHints?: boolean }): ExamPrompt[] {
  const cache = loadExamDataCache();
  return options?.includeHints ? cache.promptsWithHints : cache.promptsLite;
}

export function getServerAllRawExams(): CompactRawExam[] {
  return loadExamDataCache().rawItems;
}

export function getServerExamHintById(id: string): ExamHint | null {
  if (!id) return null;
  return loadExamDataCache().hintsById.get(id.trim()) ?? null;
}

export function getServerExamHintsByIds(ids: string[]): Record<string, ExamHint> {
  const { hintsById } = loadExamDataCache();
  const out: Record<string, ExamHint> = {};
  for (const rawId of ids) {
    const id = rawId.trim();
    if (!id) continue;
    const hint = hintsById.get(id);
    if (hint) out[id] = hint;
  }
  return out;
}

