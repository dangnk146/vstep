'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Heart, LoaderCircle } from 'lucide-react';
import type { MindmapTopic } from '@/app/mindmap/data';
import { normalizeTopic } from '@/app/mindmap/data';
import { VocabDatingApp } from './VocabDatingApp';

function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isValidIsoDate(val: string | null): val is string {
  return Boolean(val && /^\d{4}-\d{2}-\d{2}$/.test(val));
}

function MindmapDatingContent() {
  const searchParams = useSearchParams();
  const dateParam = searchParams.get('date');
  const hubParam = searchParams.get('hub');
  const branchParam = searchParams.get('branch');

  const initialDate = useMemo(
    () => (isValidIsoDate(dateParam) ? dateParam : getTodayIsoLocal()),
    [dateParam]
  );

  const [hubs, setHubs] = useState<{ id: string; data: MindmapTopic }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/mindmap?action=all')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        return res.json();
      })
      .then((json: { ok?: boolean; hubs?: { id: string; data: unknown }[]; error?: string }) => {
        if (cancelled) return;
        if (!json.ok || !Array.isArray(json.hubs)) {
          throw new Error(json.error || 'Không thể tải kho từ vựng Mindmap.');
        }
        setHubs(
          json.hubs.map((entry) => ({
            id: entry.id,
            data: normalizeTopic(entry.data),
          }))
        );
        setLoadError('');
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Không thể tải kho từ vựng Mindmap.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="fixed inset-x-0 top-0 bottom-12 z-40 flex flex-col items-center justify-center bg-background p-6 text-center overflow-hidden overscroll-none space-y-3">
        <span className="btn-dating-pink grid h-12 w-12 place-items-center rounded-2xl">
          <Heart className="h-6 w-6 fill-white text-white animate-pulse" />
        </span>
        <div className="flex items-center gap-2 text-sm font-bold text-foreground">
          <LoaderCircle className="h-4 w-4 animate-spin text-pink-500" />
          <span>Đang nạp kho từ vựng Mindmap...</span>
        </div>
      </div>
    );
  }

  if (loadError || hubs.length === 0) {
    return (
      <div className="fixed inset-x-0 top-0 bottom-12 z-40 flex flex-col items-center justify-center bg-background p-6 text-center overflow-hidden overscroll-none space-y-3">
        <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
          {loadError || 'Chưa có dữ liệu từ vựng.'}
        </p>
        <Link
          href="/mindmap"
          className="btn-metallic-silver inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-black transition active:scale-95"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Quay lại Mindmap</span>
        </Link>
      </div>
    );
  }

  return (
    <VocabDatingApp
      rawHubs={hubs}
      initialDate={initialDate}
      initialHubParam={hubParam}
      initialBranchParam={branchParam}
    />
  );
}

export default function MindmapDatingPage() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-x-0 top-0 bottom-12 z-40 flex items-center justify-center bg-background overflow-hidden overscroll-none">
          <LoaderCircle className="h-5 w-5 animate-spin text-pink-500" />
        </div>
      }
    >
      <MindmapDatingContent />
    </Suspense>
  );
}

