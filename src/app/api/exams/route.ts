import { NextResponse } from 'next/server';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import {
  getServerAllRawExams,
  getServerExamHintById,
  getServerExamHintsByIds,
  getServerExamIndex,
  type CompactRawExam,
} from '@/lib/serverExamData';

export const dynamic = 'force-dynamic';

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
const staticFileCache = new Map<string, unknown>();

async function readStaticJsonFile<T>(relativePath: string): Promise<T> {
  const useCache = process.env.NODE_ENV === 'production';
  if (useCache && staticFileCache.has(relativePath)) {
    return staticFileCache.get(relativePath) as T;
  }
  const fullPath = path.join(DATA_DIR, relativePath);
  const raw = await fs.readFile(fullPath, 'utf8');
  const parsed = JSON.parse(raw) as T;
  if (useCache) {
    staticFileCache.set(relativePath, parsed);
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

    const index = getServerExamIndex();

    // 1. Action: options -> return available schools and batches
    if (action === 'options') {
      return NextResponse.json(
        {
          ok: true,
          schools: index.schools || [],
          batches: index.batches || [],
        },
        {
          headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' },
        },
      );
    }

    // 2. Action: hint -> fast single/multi hint lookup by ID(s)
    if (action === 'hint') {
      if (!id) {
        return NextResponse.json({ ok: false, error: 'Missing exam id' }, { status: 400 });
      }
      const requestedIds = id.split(/[+,]/).map((s) => s.trim()).filter(Boolean);
      if (requestedIds.length === 1) {
        const hint = getServerExamHintById(requestedIds[0]);
        return NextResponse.json(
          { ok: true, hint },
          { headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } },
        );
      }
      const hints = getServerExamHintsByIds(requestedIds);
      return NextResponse.json(
        { ok: true, hints },
        { headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } },
      );
    }

    // 3. Action: listening -> return listening.json
    if (action === 'listening' || skill === 'listening') {
      const listeningData = await readStaticJsonFile<unknown>(index.listening?.file || 'listening.json');
      return NextResponse.json({ ok: true, data: listeningData });
    }

    // 4. Action: reading -> return reading.json
    if (action === 'reading' || skill === 'reading') {
      const readingData = await readStaticJsonFile<unknown>(index.reading?.file || 'reading.json');
      return NextResponse.json({ ok: true, data: readingData });
    }

    // 5. Filter cached compact speaking/writing items in memory (< 1ms)
    const allItems = getServerAllRawExams();

    // Filter by id if requested (strictly preserving the exact order in requestedIds)
    if (id) {
      const requestedIds = id.split('+').map((s) => s.trim()).filter(Boolean);
      const itemMap = new Map(allItems.map((item) => [item.id, item]));
      const found = requestedIds
        .map((reqId) => itemMap.get(reqId))
        .filter((item): item is CompactRawExam => Boolean(item));
      return NextResponse.json({
        ok: true,
        item: found[0] || null,
        items: found,
      });
    }

    const includeSpeaking = !skill || skill === 'speaking' || skill === 'all';
    const includeWriting = !skill || skill === 'writing' || skill === 'all';

    let items = allItems.filter((item) => {
      if (item.skill === 'speaking' && !includeSpeaking) return false;
      if (item.skill === 'writing' && !includeWriting) return false;

      if (requestedSchools.length > 0) {
        const itemSchool = (item.school || '').toLowerCase().trim();
        if (!requestedSchools.includes(itemSchool)) return false;
      }

      if (requestedBatches.length > 0) {
        const cleanItemBatch = (item.batch || '').replace(/[\/-]/g, '').toLowerCase().trim();
        if (!requestedBatches.includes(cleanItemBatch)) return false;
      }

      if (part) {
        const itemPart = String(item.part || '').toLowerCase().replace(/\s+/g, '');
        if (itemPart !== part) {
          const itemNum = itemPart.replace(/^(?:part|task)/, '');
          const reqNum = part.replace(/^(?:part|task)/, '');
          if (!itemNum || !reqNum || itemNum !== reqNum) return false;
        }
      }

      return true;
    });

    // 6. Action: random -> true Fisher-Yates shuffle, prioritizing unseen items and avoiding repeats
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

      let selected: CompactRawExam[] = [];
      let cycleReset = false;

      if (unseen.length >= targetCount) {
        selected = fisherYatesShuffle(unseen).slice(0, targetCount);
      } else {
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

    // 7. Default action: data -> return compact items
    return NextResponse.json(
      {
        ok: true,
        total: items.length,
        items,
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
        },
      },
    );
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
