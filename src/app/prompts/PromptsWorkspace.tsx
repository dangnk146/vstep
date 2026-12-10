'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { ExamPrompt } from '@/utils/examPrompts';
import { PromptsClient } from './PromptsClient';
import { FullTestClient } from './fulltest/FullTestClient';

interface PromptsWorkspaceProps {
  initialPrompts: ExamPrompt[];
  availableSchools: string[];
  availableBatches: string[];
}

const PROMPTS_LAST_MODE_KEY = 'vstep_prompts_last_mode';
const PROMPTS_MODE_EVENT = 'vstep:prompts-mode-change';

function persistPromptsMode(mode: 'single' | 'fulltest') {
  try {
    localStorage.setItem(PROMPTS_LAST_MODE_KEY, mode);
    window.dispatchEvent(new CustomEvent(PROMPTS_MODE_EVENT, { detail: mode }));
  } catch {}
}

export function PromptsWorkspace({
  initialPrompts,
  availableSchools,
  availableBatches,
}: PromptsWorkspaceProps) {
  const pathname = usePathname();
  const [activeMode, setActiveMode] = useState<'single' | 'fulltest'>(() =>
    pathname.startsWith('/prompts/fulltest') ? 'fulltest' : 'single',
  );

  // Persist current mode so the bottom "Đề thi" nav button remembers Đề lẻ vs Full Test
  useEffect(() => {
    persistPromptsMode(activeMode);
  }, [activeMode]);

  // Sync if Next.js router navigates externally (e.g., clicking Sidebar "Đề thi")
  useEffect(() => {
    setActiveMode(pathname.startsWith('/prompts/fulltest') ? 'fulltest' : 'single');
  }, [pathname]);

  // Sync on browser Back / Forward
  useEffect(() => {
    const handlePopState = () => {
      setActiveMode(
        window.location.pathname.startsWith('/prompts/fulltest')
          ? 'fulltest'
          : 'single',
      );
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Instant 0ms tab switch without unmounting or server round-trip
  const handleSwitchMode = useCallback(
    (nextMode: 'single' | 'fulltest') => {
      if (nextMode === activeMode) return;
      setActiveMode(nextMode);
      const nextPath = nextMode === 'fulltest' ? '/prompts/fulltest' : '/prompts';
      window.history.pushState(null, '', nextPath);
    },
    [activeMode],
  );

  return (
    <>
      <div className={activeMode === 'single' ? '' : 'hidden'}>
        <PromptsClient
          initialPrompts={initialPrompts}
          availableSchools={availableSchools}
          availableBatches={availableBatches}
          isActive={activeMode === 'single'}
          onSwitchMode={handleSwitchMode}
        />
      </div>
      <div className={activeMode === 'fulltest' ? '' : 'hidden'}>
        <FullTestClient
          initialPrompts={initialPrompts}
          availableSchools={availableSchools}
          availableBatches={availableBatches}
          isActive={activeMode === 'fulltest'}
          onSwitchMode={handleSwitchMode}
        />
      </div>
    </>
  );
}

