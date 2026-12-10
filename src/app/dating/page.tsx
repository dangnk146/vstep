import React from 'react';
import { getServerExamPrompts } from '@/lib/serverExamData';
import { DatingClient } from './DatingClient';

export default function DatingPage() {
  const initialPrompts = getServerExamPrompts({ includeHints: false });
  return <DatingClient initialPrompts={initialPrompts} />;
}
