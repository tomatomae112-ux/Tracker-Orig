import React from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Clock,
  FileSpreadsheet,
  Flame,
  FolderKanban,
  Grid2x2,
  HardDrive,
  LayoutDashboard,
  Repeat,
  Settings,
  Timer,
} from 'lucide-react';
import { AppTab } from '../types';
import { CANDENCE_LOGGER_HEADERS_17 } from '../services/excelExport';

interface GuideViewProps {
  onNavigateTab: (tab: AppTab) => void;
}

const TAB_GUIDE: Array<{
  tab: AppTab;
  name: string;
  icon: React.FC<{ className?: string }>;
  accent: string;
  summary: string;
  tips: string[];
}> = [
  {
    tab: 'dashboard',
    name: 'Dashboard',
    icon: LayoutDashboard,
    accent: 'text-blue-500 bg-blue-500/10',
    summary: 'Your offline command center showing the live focus timer, daily timeline, quick habits, and upcoming countdowns at a glance.',
    tips: [
      'Opens directly with zero login screens.',
      'Check off quick habits or jump straight into a Pomodoro session.',
    ],
  },
  {
    tab: 'calendar',
    name: 'Calendar',
    icon: CalendarDays,
    accent: 'text-indigo-500 bg-indigo-500/10',
    summary: 'Full offline Day, Week, Month, and Year calendar displaying your local events, scheduled tasks, and habits.',
    tips: [
      'Create, edit, and delete events saved permanently on your device.',
      'Completed focus sessions appear on your timeline without needing internet access.',
    ],
  },
  {
    tab: 'tasks',
    name: 'Tasks',
    icon: CheckSquare,
    accent: 'text-sky-500 bg-sky-500/10',
    summary: 'Full task workspace with Folder Groups, Project Folders, drag-and-drop List reordering, Subtasks, Kanban Board, and Timeline view.',
    tips: [
      'Folders organize projects inside Candence and stay completely independent from Excel Categories.',
      'Set Planned Date, Planned Time, and Duration (like Google Calendar) separately from Due Date (deadline).',
      'Status and Start/End times update automatically: Not Started when created, In Progress when a focus timer runs, and Done when checked off.',
      'Changing a Planned Date asks whether it was just a wrong date/typo or procrastination so your log stays accurate.',
    ],
  },
  {
    tab: 'matrix',
    name: 'Matrix',
    icon: Grid2x2,
    accent: 'text-violet-500 bg-violet-500/10',
    summary: 'Eisenhower Priority Matrix organizing your tasks across Do First (Q1), Schedule (Q2), Delegate (Q3), and Eliminate (Q4).',
    tips: ['Drag or move tasks between quadrants as priorities change.'],
  },
  {
    tab: 'timer',
    name: 'Timer',
    icon: Timer,
    accent: 'text-rose-500 bg-rose-500/10',
    summary: 'Multi-mode Focus Timer featuring Pomodoro, Stopwatch, and Countdown modes linked to any task.',
    tips: [
      'Every finished session is saved locally and contributes to Total Hours Tracked and task duration.',
      'Customize Pomodoro intervals anytime in Settings.',
    ],
  },
  {
    tab: 'habits',
    name: 'Habits',
    icon: Repeat,
    accent: 'text-emerald-500 bg-emerald-500/10',
    summary: 'Daily habit tracker supporting boolean habits, measurable multi-step habits (like 8 glasses of water), and routine time slots.',
    tips: [
      'Assign an Excel Category, Start/End time, and Tags independently of folders.',
      'Supports daily, weekdays, weekly, specific days, times per week, and specific dates.',
    ],
  },
  {
    tab: 'habit_matrix',
    name: 'Habit Matrix',
    icon: Flame,
    accent: 'text-amber-500 bg-amber-500/10',
    summary: 'Visual calendar streak grid displaying daily completion intensity, current streaks, longest streaks, and total days completed per habit.',
    tips: ['Spot missed days quickly and protect your active streaks.'],
  },
  {
    tab: 'countdowns',
    name: 'Countdown',
    icon: Clock,
    accent: 'text-cyan-500 bg-cyan-500/10',
    summary: 'Dedicated countdown cards tracking upcoming exams, deadlines, trips, and personal milestones.',
    tips: ['Keep critical target dates visible from both the Dashboard and Countdown tabs.'],
  },
  {
    tab: 'analytics',
    name: 'Analytics',
    icon: BarChart3,
    accent: 'text-teal-500 bg-teal-500/10',
    summary: 'Spreadsheet Compilation summary calculating Today, Last 7d, Last 14d, Last 30d, and All Time totals alongside the full Procrastination Log.',
    tips: [
      'Tracks Tasks Completed, Habits Logged, Procrastinations Logged, Total Hours Tracked, and Average Delay in Days.',
      'Add, edit, or delete Procrastination Log entries directly from Analytics.',
    ],
  },
  {
    tab: 'settings',
    name: 'Settings',
    icon: Settings,
    accent: 'text-slate-500 bg-slate-500/15',
    summary: 'Excel Export (Candence_Logger), JSON Backup & Restore, Category Manager, local folder sync, theme toggle, and timer preferences.',
    tips: [
      'Use Copy Row 5 TSV to paste directly into Row 5 of your Google Sheet.',
      'Use Export .xlsx for offline SheetJS workbooks ready to archive or open in Excel.',
    ],
  },
];

export const GuideView: React.FC<GuideViewProps> = ({ onNavigateTab }) => {
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-white/[0.07] dark:bg-[#171a21]">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-500">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Candence Complete Guide
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Everything in Candence runs 100% offline directly on your device using IndexedDB and localStorage — zero accounts, zero cloud syncing, and fully ready for Capacitor Android APK builds.
            </p>
          </div>
        </div>
      </div>

      {/* Folder vs Category explanation */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-white/[0.07] dark:bg-[#171a21]">
          <div className="flex items-center gap-2 text-blue-500">
            <FolderKanban className="h-4.5 w-4.5" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              App Folders vs. Excel Categories
            </h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <strong>Folders &amp; Projects</strong> are strictly for organizing tasks inside the app (e.g. <em>Thesis Chapter 2</em> or <em>Client Alpha</em>). <strong>Categories</strong> are independent spreadsheet labels (e.g. <em>Study</em>, <em>Work</em>, <em>Health</em>) used for Excel rollups and Analytics. Both your <strong>Folder</strong> and <strong>Tags</strong> are exported alongside your data in <code className="font-mono">Candence_Logger</code>.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-white/[0.07] dark:bg-[#171a21]">
          <div className="flex items-center gap-2 text-emerald-500">
            <HardDrive className="h-4.5 w-4.5" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Offline Storage &amp; Backups
            </h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            All tasks, habits, streaks, calendar events, countdowns, timer sessions, and procrastination entries auto-save to your device. Periodically export a <strong>JSON Backup</strong> in Settings (or link a desktop Documents folder) so you can safely transfer data across phones or computers.
          </p>
        </div>
      </div>

      {/* Every Tab Guide */}
      <div>
        <h3 className="mb-3 font-display text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Navigation Tabs Overview
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {TAB_GUIDE.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.tab}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-white/[0.07] dark:bg-[#171a21]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${item.accent}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.name}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab(item.tab)}
                      className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.06]"
                    >
                      Open
                    </button>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.summary}
                  </p>
                </div>
                <ul className="mt-3 space-y-1 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
                  {item.tips.map((tip) => (
                    <li key={tip}>• {tip}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* Excel Export Schema Reference */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-white/[0.07] dark:bg-[#171a21]">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-4.5 w-4.5 text-emerald-500" />
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Exact Excel Schema — <span className="font-mono text-emerald-500">Candence_Logger</span>
          </h3>
        </div>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          Sheet name is strictly <code className="font-mono">Candence_Logger</code>. Dates are exported as{' '}
          <code className="font-mono">YYYY-MM-DD</code>, times as 24-hour{' '}
          <code className="font-mono">HH:MM</code>, <code className="font-mono">Record Type</code> as{' '}
          <code className="font-mono">Task</code>, <code className="font-mono">Habit</code>, or{' '}
          <code className="font-mono">Procrastination</code>, and <code className="font-mono">Routed?</code> as{' '}
          <code className="font-mono">No</code>. Paste directly into Row 5 of your Google Sheet.
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {CANDENCE_LOGGER_HEADERS_17.map((header, idx) => (
            <span
              key={header}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] text-slate-700 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-300"
            >
              {idx + 1}. {header}
            </span>
          ))}
          <span className="rounded-md border border-blue-500/25 bg-blue-500/10 px-2 py-1 font-mono text-[10px] text-blue-600 dark:text-blue-300">
            18. Folder (opt.)
          </span>
          <span className="rounded-md border border-blue-500/25 bg-blue-500/10 px-2 py-1 font-mono text-[10px] text-blue-600 dark:text-blue-300">
            19. Tags (opt.)
          </span>
        </div>
      </div>
    </div>
  );
};
