import {
  getPromptSortTimestamp,
  toReadablePromptText,
  type ExamPrompt,
} from '@/utils/examPrompts';

export interface FullTestSet {
  key: string;
  slug: string;
  school: string;
  batch: string;
  group: string;
  displayTitle: string;
  examDateLabel: string;
  shiftLabel: string;
  sortTimestamp: number;
  isNew: boolean;
  writingTask1: ExamPrompt[];
  writingTask2: ExamPrompt[];
  speakingPart1: ExamPrompt[];
  speakingPart2: ExamPrompt[];
  speakingPart3: ExamPrompt[];
  presentPartsCount: number;
  isComplete: boolean;
  hasBothSkills: boolean;
  totalQuestions: number;
}

export interface FullTestDateGroup {
  dateLabel: string;
  sets: FullTestSet[];
}

export function slugifyVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildBaseSlug(school: string, batch: string, group: string): string {
  const cleanedGroup = group
    .replace(/^Đề thi thực tế\s+/i, '')
    .replace(/^Bộ đề thi thực tế\s*/i, '')
    .trim();

  const schoolSlug = slugifyVietnamese(school);
  const groupSlug = slugifyVietnamese(cleanedGroup);
  const batchSlug = slugifyVietnamese(batch);

  if (groupSlug) {
    if (schoolSlug && !groupSlug.startsWith(`${schoolSlug}-`) && groupSlug !== schoolSlug) {
      return `${schoolSlug}-${groupSlug}`;
    }
    return groupSlug;
  }

  return [schoolSlug, batchSlug].filter(Boolean).join('-') || 'vstep-test';
}

function cleanDisplayTitle(group: string): string {
  return group.replace(/^Đề thi thực tế\s+/i, '').trim() || group;
}

function formatSetLabel(raw: string): string {
  return raw
    .replace(/\bCa\s+(\d+)\b/gi, 'Đề $1')
    .replace(/\bCa\s+bổ\s+sung\b/gi, 'Đề bổ sung')
    .replace(/^[-–:,\s]+|[-–:,\s]+$/g, '')
    .trim();
}

function extractDateAndShift(
  school: string,
  batch: string,
  group: string,
): { examDateLabel: string; shiftLabel: string } {
  const cleaned = cleanDisplayTitle(group);
  const dateMatch = cleaned.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);

  const escapedSchool = school.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const schoolRegex = new RegExp(`^${escapedSchool}\\b\\s*[-–:]?\\s*`, 'i');

  if (dateMatch) {
    const dd = dateMatch[1].padStart(2, '0');
    const mm = dateMatch[2].padStart(2, '0');
    const yyyy = dateMatch[3];
    const examDateLabel = `${dd}/${mm}/${yyyy}`;

    let rest = cleaned
      .replace(dateMatch[0], '')
      .replace(schoolRegex, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (rest.startsWith('(') && rest.endsWith(')')) {
      rest = rest.slice(1, -1).trim();
    }
    rest = formatSetLabel(rest);

    return {
      examDateLabel,
      shiftLabel: rest || 'Đề thi chính',
    };
  }

  const examDateLabel = batch ? `Đợt ${batch}` : 'Khác';
  let rest = cleaned.replace(schoolRegex, '').trim();
  if (batch) {
    const escapedBatch = batch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    rest = rest.replace(new RegExp(`\\b${escapedBatch}\\b`, 'g'), '').trim();
  }
  if (rest.startsWith('(') && rest.endsWith(')')) {
    rest = rest.slice(1, -1).trim();
  }
  rest = formatSetLabel(rest);

  return {
    examDateLabel,
    shiftLabel: rest || formatSetLabel(cleaned) || cleaned,
  };
}

function isThematicOldBank(batch: string, group: string): boolean {
  if (batch !== '09/2026') return false;
  return !group.toLowerCase().includes('thực tế');
}

export function buildFullTestSets(prompts: ExamPrompt[]): FullTestSet[] {
  const grouped = new Map<
    string,
    {
      school: string;
      batch: string;
      group: string;
      items: ExamPrompt[];
    }
  >();

  for (const prompt of prompts) {
    const school = prompt.school || 'VSTEP';
    const batch = prompt.batch || '';
    const group = prompt.group || 'Chưa phân nhóm';

    if (isThematicOldBank(batch, group)) continue;

    const key = `${school}|${batch}|${group}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.items.push(prompt);
    } else {
      grouped.set(key, { school, batch, group, items: [prompt] });
    }
  }

  const rawSets: Omit<FullTestSet, 'slug'>[] = [];

  for (const [key, entry] of grouped.entries()) {
    const writingTask1: ExamPrompt[] = [];
    const writingTask2: ExamPrompt[] = [];
    const speakingPart1: ExamPrompt[] = [];
    const speakingPart2: ExamPrompt[] = [];
    const speakingPart3: ExamPrompt[] = [];

    let sortTimestamp = 0;
    let isNew = false;

    for (const item of entry.items) {
      const ts = getPromptSortTimestamp(item);
      if (ts > sortTimestamp) sortTimestamp = ts;
      if (item.isNew) isNew = true;

      switch (item.category) {
        case 'writing-task1':
          writingTask1.push(item);
          break;
        case 'writing-task2':
          writingTask2.push(item);
          break;
        case 'speaking-part1':
          speakingPart1.push(item);
          break;
        case 'speaking-part2':
          speakingPart2.push(item);
          break;
        case 'speaking-part3':
          speakingPart3.push(item);
          break;
      }
    }

    const hasWriting = writingTask1.length + writingTask2.length > 0;
    const hasSpeaking = speakingPart1.length + speakingPart2.length + speakingPart3.length > 0;
    const hasBothSkills = hasWriting && hasSpeaking;

    const presentPartsCount =
      (writingTask1.length > 0 ? 1 : 0) +
      (writingTask2.length > 0 ? 1 : 0) +
      (speakingPart1.length > 0 ? 1 : 0) +
      (speakingPart2.length > 0 ? 1 : 0) +
      (speakingPart3.length > 0 ? 1 : 0);

    // Include every real exam shift regardless of whether some parts were not recalled by reviewers
    if (presentPartsCount === 0) continue;

    const { examDateLabel, shiftLabel } = extractDateAndShift(
      entry.school,
      entry.batch,
      entry.group,
    );

    rawSets.push({
      key,
      school: entry.school,
      batch: entry.batch,
      group: entry.group,
      displayTitle: cleanDisplayTitle(entry.group),
      examDateLabel,
      shiftLabel,
      sortTimestamp,
      isNew,
      writingTask1,
      writingTask2,
      speakingPart1,
      speakingPart2,
      speakingPart3,
      presentPartsCount,
      isComplete: presentPartsCount === 5,
      hasBothSkills,
      totalQuestions: entry.items.length,
    });
  }

  // Deterministic sort BEFORE slug collision resolution so slugs stay stable
  rawSets.sort((a, b) => {
    if (b.sortTimestamp !== a.sortTimestamp) return b.sortTimestamp - a.sortTimestamp;
    if (a.school !== b.school) return a.school.localeCompare(b.school);
    return a.group.localeCompare(b.group, 'vi');
  });

  const usedSlugs = new Map<string, number>();

  return rawSets.map((set) => {
    const base = buildBaseSlug(set.school, set.batch, set.group);
    const count = usedSlugs.get(base) ?? 0;
    usedSlugs.set(base, count + 1);
    const slug = count === 0 ? base : `${base}-${count + 1}`;
    return { ...set, slug };
  });
}

export function findFullTestByParam(
  sets: FullTestSet[],
  testParam: string | null | undefined,
): FullTestSet | null {
  if (!testParam) return null;
  const normalized = testParam.trim().toLowerCase();
  if (!normalized) return null;

  const exactSlug = sets.find((s) => s.slug.toLowerCase() === normalized);
  if (exactSlug) return exactSlug;

  const byGroup = sets.find(
    (s) =>
      s.group.toLowerCase() === normalized ||
      s.key.toLowerCase() === normalized,
  );
  return byGroup ?? null;
}

export function matchesFullTestSearch(set: FullTestSet, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  if (
    set.group.toLowerCase().includes(q) ||
    set.school.toLowerCase().includes(q) ||
    set.batch.toLowerCase().includes(q) ||
    set.slug.toLowerCase().includes(q)
  ) {
    return true;
  }

  const allItems = [
    ...set.writingTask1,
    ...set.writingTask2,
    ...set.speakingPart1,
    ...set.speakingPart2,
    ...set.speakingPart3,
  ];

  return allItems.some(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.content.toLowerCase().includes(q),
  );
}

export function groupFullTestsByDate(sets: FullTestSet[]): FullTestDateGroup[] {
  const groups = new Map<string, FullTestSet[]>();
  for (const set of sets) {
    const existing = groups.get(set.examDateLabel);
    if (existing) {
      existing.push(set);
    } else {
      groups.set(set.examDateLabel, [set]);
    }
  }
  return Array.from(groups.entries()).map(([dateLabel, items]) => ({
    dateLabel,
    sets: items,
  }));
}

export function generateFullTestMarkdown(test: FullTestSet): string {
  const lines: string[] = [
    `# ${test.group}`,
    '',
    `- **Trường:** ${test.school}`,
    ...(test.batch ? [`- **Đợt thi:** ${test.batch}`] : []),
    `- **Ngày thi:** ${test.examDateLabel}`,
    '',
    '---',
    '',
  ];

  const appendSection = (heading: string, items: ExamPrompt[]) => {
    if (items.length === 0) return;
    lines.push(`## ${heading}`, '');
    items.forEach((p, idx) => {
      const titlePrefix = items.length > 1 ? `${idx + 1}. ` : '';
      lines.push(`### ${titlePrefix}${p.title}`, '', toReadablePromptText(p.content), '');
    });
  };

  appendSection('Writing Task 1', test.writingTask1);
  appendSection('Writing Task 2', test.writingTask2);
  appendSection('Speaking Part 1', test.speakingPart1);
  appendSection('Speaking Part 2', test.speakingPart2);
  appendSection('Speaking Part 3', test.speakingPart3);

  return lines.join('\n').trim() + '\n';
}

