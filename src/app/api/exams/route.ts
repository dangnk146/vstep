import { NextResponse } from 'next/server';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

export const dynamic = 'force-dynamic';

type ExamFileEntry = {
  school: string;
  batch: string;
  file: string;
  count: number;
};

type ExamIndex = {
  schools: string[];
  batches: string[];
  speaking: ExamFileEntry[];
  writing: ExamFileEntry[];
  listening: { file: string; totalVideos?: number };
  reading: { file: string; totalTests?: number };
};

type RawExamItem = {
  id: string;
  skill: 'speaking' | 'writing' | 'listening';
  part: string;
  title: string;
  content: string;
  group?: string;
  school?: string;
  batch?: string;
  videoId?: string;
  [key: string]: unknown;
};

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
const fileCache = new Map<string, unknown>();

async function readJsonFile<T>(relativePath: string): Promise<T> {
  const useCache = process.env.NODE_ENV === 'production';
  if (useCache && fileCache.has(relativePath)) {
    return fileCache.get(relativePath) as T;
  }
  const fullPath = path.join(DATA_DIR, relativePath);
  const raw = await fs.readFile(fullPath, 'utf8');
  const parsed = JSON.parse(raw) as T;
  if (useCache) {
    fileCache.set(relativePath, parsed);
  }
  return parsed;
}

function parseFilterTokens(raw: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed || trimmed.toLowerCase() === 'all') continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

function fisherYatesShuffle<T>(input: T[]): T[] {
  const arr = [...input];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function getIndex(): Promise<ExamIndex> {
  return readJsonFile<ExamIndex>('index.json');
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action') || 'data';
    const skill = searchParams.get('skill')?.toLowerCase().trim();
    const rawSchool = searchParams.get('school') || searchParams.get('matruong');
    const rawBatch = searchParams.get('batch') || searchParams.get('dotthi');
    const requestedSchools = parseFilterTokens(rawSchool).map((s) => s.toLowerCase());
    const requestedBatches = parseFilterTokens(rawBatch).map((b) =>
      b.replace(/[\/-]/g, '').toLowerCase(),
    );
    const part = searchParams.get('part')?.toLowerCase().replace(/\s+/g, '');
    const id = searchParams.get('id')?.trim();
    const countParam = Math.max(1, Number(searchParams.get('count')) || 1);
    const excludeIds = new Set(
      (searchParams.get('exclude') || '')
        .split(/[,+]/)
        .map((s) => s.trim())
        .filter(Boolean),
    );
    const currentIds = new Set(
      (searchParams.get('current') || '')
        .split(/[,+]/)
        .map((s) => s.trim())
        .filter(Boolean),
    );

    const index = await getIndex();

    // 1. Action: options -> return available schools and batches
    if (action === 'options') {
      return NextResponse.json({
        ok: true,
        schools: index.schools || [],
        batches: index.batches || [],
      });
    }

    // 2. Action: listening -> return listening.json
    if (action === 'listening' || skill === 'listening') {
      const listeningData = await readJsonFile<unknown>(index.listening?.file || 'listening.json');
      return NextResponse.json({ ok: true, data: listeningData });
    }

    // 3. Action: reading -> return reading.json
    if (action === 'reading' || skill === 'reading') {
      const readingData = await readJsonFile<unknown>(index.reading?.file || 'reading.json');
      return NextResponse.json({ ok: true, data: readingData });
    }

    // 4. Determine matching data files (supports comma-separated multi-select schools & batches)
    const filterMatches = (entry: ExamFileEntry) => {
      // If a specific exam id is requested, search all files for the skill so it can always be found
      if (id) return true;
      if (requestedSchools.length > 0) {
        const entrySchool = entry.school.toLowerCase().trim();
        if (!requestedSchools.includes(entrySchool)) {
          return false;
        }
      }
      if (requestedBatches.length > 0) {
        const cleanEntryBatch = entry.batch.replace(/[\/-]/g, '').toLowerCase().trim();
        if (!requestedBatches.includes(cleanEntryBatch)) {
          return false;
        }
      }
      return true;
    };

    const targetFiles: string[] = [];
    const includeSpeaking = !skill || skill === 'speaking' || skill === 'all';
    const includeWriting = !skill || skill === 'writing' || skill === 'all';

    if (includeSpeaking && Array.isArray(index.speaking)) {
      for (const entry of index.speaking) {
        if (filterMatches(entry)) targetFiles.push(entry.file);
      }
    }

    if (includeWriting && Array.isArray(index.writing)) {
      for (const entry of index.writing) {
        if (filterMatches(entry)) targetFiles.push(entry.file);
      }
    }

    // Read items from target files
    const itemArrays = await Promise.all(
      targetFiles.map((file) => readJsonFile<RawExamItem[]>(file)),
    );
    let items = itemArrays.flat();

    // Filter by id if requested (strictly preserving the exact order in requestedIds)
    if (id) {
      const requestedIds = id.split('+').map((s) => s.trim()).filter(Boolean);
      const itemMap = new Map(items.map((item) => [item.id, item]));
      const found = requestedIds
        .map((reqId) => itemMap.get(reqId))
        .filter((item): item is RawExamItem => Boolean(item));
      return NextResponse.json({
        ok: true,
        item: found[0] || null,
        items: found,
      });
    }

    // Filter by part if requested (handles part1, task1, 1 interchangeably)
    if (part) {
      items = items.filter((item) => {
        const itemPart = String(item.part || '').toLowerCase().replace(/\s+/g, '');
        if (itemPart === part) return true;
        const itemNum = itemPart.replace(/^(?:part|task)/, '');
        const reqNum = part.replace(/^(?:part|task)/, '');
        if (itemNum && reqNum && itemNum === reqNum) return true;
        return false;
      });
    }

    // 5. Action: random -> true Fisher-Yates shuffle, prioritizing unseen items and avoiding repeats
    if (action === 'random') {
      if (items.length === 0) {
        return NextResponse.json(
          { ok: false, error: 'Không tìm thấy đề thi phù hợp với tiêu chí đã chọn.', items: [] },
          {
            status: 404,
            headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
          },
        );
      }

      const targetCount = Math.min(countParam, items.length);
      const allExcluded = new Set<string>([...excludeIds, ...currentIds]);
      const unseen = items.filter((item) => !allExcluded.has(item.id));

      let selected: RawExamItem[] = [];
      let cycleReset = false;

      if (unseen.length >= targetCount) {
        selected = fisherYatesShuffle(unseen).slice(0, targetCount);
      } else {
        // Pool exhausted -> take any remaining unseen first, then start a fresh cycle avoiding currentIds
        cycleReset = true;
        const pickedUnseen = fisherYatesShuffle(unseen);
        const pickedIds = new Set(pickedUnseen.map((item) => item.id));
        const remainingNeeded = targetCount - pickedUnseen.length;

        const nonCurrentFallback = items.filter(
          (item) => !pickedIds.has(item.id) && !currentIds.has(item.id),
        );
        const currentFallback = items.filter(
          (item) => !pickedIds.has(item.id) && currentIds.has(item.id),
        );

        const fallbackPool = [
          ...fisherYatesShuffle(nonCurrentFallback),
          ...fisherYatesShuffle(currentFallback),
        ];

        selected = [...pickedUnseen, ...fallbackPool.slice(0, remainingNeeded)];
      }

      return NextResponse.json(
        {
          ok: true,
          items: selected,
          totalPool: items.length,
          cycleReset,
        },
        {
          headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate',
          },
        },
      );
    }

    // 6. Default action: data -> return items
    return NextResponse.json({
      ok: true,
      total: items.length,
      items,
    });
  } catch (error) {
    console.error('API /api/exams error:', error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Lỗi hệ thống khi tải đề thi.',
      },
      { status: 500 },
    );
  }
}
