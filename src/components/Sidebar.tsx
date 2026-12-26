'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  BookOpen,
  GraduationCap,
  Headphones,
  Lightbulb,
  Mic,
  Moon,
  PenTool,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import { ExamToolsBar } from '@/components/ExamToolsBar';

import { READING_TESTS } from '@/app/reading/readingTests';

type NavItem = {
  name: string;
  href: string;
  icon: LucideIcon;
};

const skillItems: NavItem[] = [
  { name: 'Listening', href: '/listening', icon: Headphones },
  { name: 'Reading', href: '/reading', icon: BookOpen },
  { name: 'Writing', href: '/writing', icon: PenTool },
  { name: 'Speaking', href: '/speaking', icon: Mic },
];

export default function Sidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toggleTheme } = useTheme();
  const [promptsHref, setPromptsHref] = useState('/prompts');

  // Remember whether the user was last viewing Đề lẻ (/prompts) or Full Test (/prompts/fulltest)
  useEffect(() => {
    const syncPromptsHref = () => {
      try {
        const lastMode = localStorage.getItem('vstep_prompts_last_mode');
        if (lastMode === 'fulltest') {
          const lastSlug = localStorage.getItem('vstep_prompts_last_fulltest_slug');
          setPromptsHref(
            lastSlug
              ? `/prompts/fulltest?test=${encodeURIComponent(lastSlug)}`
              : '/prompts/fulltest',
          );
        } else {
          setPromptsHref('/prompts');
        }
      } catch { }
    };

    syncPromptsHref();
    window.addEventListener('vstep:prompts-mode-change', syncPromptsHref);
    window.addEventListener('storage', syncPromptsHref);
    return () => {
      window.removeEventListener('vstep:prompts-mode-change', syncPromptsHref);
      window.removeEventListener('storage', syncPromptsHref);
    };
  }, [pathname]);

  // Always reset inner <main> and outer viewport scroll to top when switching routes/tabs on mobile & desktop
  useEffect(() => {
    const resetScroll = () => {
      const mainEl = document.getElementById('vstep-main-content');
      if (mainEl) {
        mainEl.scrollTop = 0;
      }
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };

    resetScroll();
    const rafId = window.requestAnimationFrame(resetScroll);
    const timerId = window.setTimeout(resetScroll, 120);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [pathname]);
  const activeSection = pathname.startsWith('/listening/')
    ? pathname.match(/\/(part[123])\//)?.[1] ?? 'part1'
    : pathname.startsWith('/reading/')
      ? pathname.match(/^\/reading\/(part[1-6])(?:\/|$)/)?.[1] ?? 'part1'
      : pathname === '/reading' || pathname.startsWith('/reading/')
        ? searchParams.get('part') ?? 'part1'
        : pathname.startsWith('/writing/')
          ? pathname.match(/^\/writing\/(task1|task2|free)$/)?.[1] ?? 'task1'
          : pathname === '/writing'
            ? searchParams.get('task') ?? 'task1'
            : pathname.startsWith('/speaking/')
              ? pathname.match(/^\/speaking\/(part[123])$/)?.[1] ?? 'part1'
              : pathname === '/speaking'
                ? searchParams.get('part') ?? 'part1'
                : '';

  const sectionItems = pathname === '/writing' || /^\/writing\/(task1|task2|free)$/.test(pathname)
    ? [
      { id: 'task1', label: 'Task 1' },
      { id: 'task2', label: 'Task 2' },
      { id: 'free', label: 'Tự do' },
    ]
    : pathname === '/reading' || pathname.startsWith('/reading/')
      ? (READING_TESTS.length > 0
        ? Array.from({ length: READING_TESTS.length }, (_, index) => ({
          id: `part${index + 1}`,
          label: `Part ${index + 1}`,
        }))
        : null)
      : pathname === '/speaking' || /^\/speaking\/part[123]$/.test(pathname) || pathname.startsWith('/listening/')
        ? [
          { id: 'part1', label: 'Part 1' },
          { id: 'part2', label: 'Part 2' },
          { id: 'part3', label: 'Part 3' },
        ]
        : null;

  return (
    <aside className="fixed inset-x-0 bottom-0 z-50 border-t border-red-200/80 dark:border-amber-500/25 bg-card/95 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur">
      {sectionItems && (
        <nav
          className="absolute bottom-full left-1/2 z-10 -mb-px flex -translate-x-1/2 max-w-[96vw] items-end gap-1 overflow-x-auto px-1 pb-0 select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label="Chọn phần luyện tập"
        >
          {sectionItems.map(({ id, label }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  if (pathname === '/reading' || pathname.startsWith('/reading/')) {
                    window.history.pushState(null, '', `/reading/${id}/passage1`);
                  } else if (pathname === '/writing' || /^\/writing\/(task1|task2|free)$/.test(pathname)) {
                    window.history.pushState(null, '', `/writing/${id}`);
                  } else if (pathname === '/speaking' || /^\/speaking\/part[123]$/.test(pathname)) {
                    window.history.pushState(null, '', `/speaking/${id}`);
                  }
                  window.dispatchEvent(new CustomEvent('vstep:select-section', {
                    detail: {
                      skill: pathname === '/writing' || pathname.startsWith('/writing/')
                        ? 'writing'
                        : pathname === '/speaking' || pathname.startsWith('/speaking/')
                          ? 'speaking'
                          : pathname === '/reading'
                            ? 'reading'
                            : 'listening',
                      section: id,
                    },
                  }));
                  const mainEl = document.getElementById('vstep-main-content');
                  if (mainEl) mainEl.scrollTop = 0;
                  window.scrollTo(0, 0);
                }}
                className={`flex h-8 shrink-0 items-center justify-center rounded-t-md border border-b-0 px-3 text-[11px] font-bold transition-colors cursor-pointer sm:h-8.5 sm:px-4 sm:text-xs ${active
                    ? 'border-primary bg-primary text-primary-foreground shadow-xs font-black'
                    : 'border-border/70 bg-card/90 text-muted-foreground hover:bg-card hover:text-foreground hover:border-border'
                  }`}
              >
                {label}
              </button>
            );
          })}
        </nav>
      )}
      <div className="relative mx-auto flex h-12 w-full max-w-6xl items-center justify-between gap-2 px-2 sm:px-4">
        <div className="flex shrink-0 items-center gap-1">
          <Link
            href="/"
            className="hidden shrink-0 items-center gap-1.5 text-xs font-extrabold text-foreground sm:flex"
            aria-label="VSTEP Prep - Trang chủ"
          >
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-red-600/12 text-red-700 dark:bg-amber-400/15 dark:text-amber-300">
              <GraduationCap className="h-4 w-4" />
            </span>
            <span className="hidden xl:inline">VSTEP</span>
          </Link>
          {[
            { name: 'Ngân hàng đề', href: promptsHref, icon: Sparkles },
          ].map(({ name, href, icon: Icon }) => {
            const active = pathname === '/prompts' || pathname.startsWith('/prompts/');
            return (
              <Link
                key="prompts-nav"
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex h-8 shrink-0 items-center gap-1 rounded-lg px-1.5 text-[9px] font-bold transition-colors sm:h-9 sm:gap-1.5 sm:px-2 sm:text-[10px] ${active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="whitespace-nowrap">{name === 'Ngân hàng đề' ? 'Đề thi' : name}</span>
              </Link>
            );
          })}
        </div>

        <nav aria-label="Bốn kỹ năng" className="absolute left-1/2 flex -translate-x-1/2 items-center justify-center gap-0.5">
          {skillItems.map(({ name, href, icon: Icon }) => {
            const active = pathname === href
              || ((href === '/listening' || href === '/reading')
                && pathname.startsWith(`${href}/`))
              || ((href === '/writing' || href === '/speaking')
                && pathname.startsWith(`${href}/`)
                && pathname !== `${href}/settings`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex h-8 min-w-9 items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-bold transition-colors sm:h-9 sm:min-w-0 sm:gap-1.5 sm:px-2.5 sm:text-[11px] ${active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden whitespace-nowrap sm:inline">{name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <ExamToolsBar />

          <Link
            href="/mindmap"
            className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg border transition-colors cursor-pointer sm:h-9 ${pathname === '/mindmap' || pathname.startsWith('/mindmap/')
                ? 'border-amber-500 bg-transparent text-amber-600 dark:text-amber-400'
                : 'border-border bg-transparent text-muted-foreground hover:border-amber-500/50 hover:text-foreground'
              } p-0.5 xl:pl-2.5 xl:pr-0.5`}
            aria-label="Mindmap Ý tưởng & Từ vựng VSTEP"
            title="Mindmap Ý tưởng VSTEP"
          >
            <span className="hidden whitespace-nowrap text-[11px] font-bold xl:inline">
              Mindmap
            </span>
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-md transition-colors sm:h-7.5 sm:w-7.5 ${pathname === '/mindmap' || pathname.startsWith('/mindmap/')
                  ? 'bg-amber-500 text-white shadow-2xs'
                  : 'bg-amber-500/20 text-amber-600 dark:bg-amber-500/30 dark:text-amber-300'
                }`}
            >
              <Lightbulb className="h-4 w-4" />
            </span>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
            aria-label="Đổi giao diện sáng/tối"
            title="Đổi giao diện sáng/tối"
          >
            <Moon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
