import React from 'react';
import { getServerExamOptions, getServerExamPrompts } from '@/lib/serverExamData';
import { PromptsWorkspace } from './PromptsWorkspace';

export default function PromptsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialPrompts = getServerExamPrompts({ includeHints: false });
  const { schools, batches } = getServerExamOptions();

  return (
    <>
      <PromptsWorkspace
        initialPrompts={initialPrompts}
        availableSchools={schools}
        availableBatches={batches}
      />
      {children}
    </>
  );
}

