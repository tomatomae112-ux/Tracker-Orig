import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Flame,
  FolderKanban,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { Habit, ProcrastinationEntry, ProjectFolder, SessionRecord } from '../types';
import { HabitIconGlyph, getHabitColorHex } from '../utils/habitStyle';
import {
  computeScientificHabitAnalytics,
  formatHoursMinutes,
  formatManilaDate,
  getHabitDayStatus,
  getLocalOffsetYmd,
  getLocalTodayYmd,
  getManilaParts,
  isHabitScheduledOnDate,
  makeManilaDate,
  toLocalYmd,
  toYmdDate,
} from '../utils/time';

type AnalyticsRange = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface AnalyticsViewProps {
  sessions: SessionRecord[];
  folders: ProjectFolder[];
  habits: Habit[];
  procrastinations?: ProcrastinationEntry[];
  onAddProcrastination?: () => void;
  onEditProcrastination?: (entry: ProcrastinationEntry) => void;
  onDeleteProcrastination?: (id: string) => void;
  onOpenExport?: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  sessions,
  folders,
  habits,
  procrastinations = [],
  onAddProcrastination,
  onEditProcrastination,
  onDeleteProcrastination,
  onOpenExport,
}) => {
  const [range, setRange] = useState<AnalyticsRange>('weekly');
  const [hoveredBucket, setHoveredBucket] = useState<number | null>(null);

  const now = new Date();
  const todayYmd = getLocalTodayYmd();

  // Filter sessions, build buckets, and collect exact date list for Habit Completion Rate
  const { filteredSessions, buckets, rangeLabel, periodYmds } = useMemo(() => {
    const nowParts = getManilaParts(now);

    if (range === 'daily') {
      const todaySessions = sessions.filter((s) => toLocalYmd(new Date(s.endTime)) === todayYmd);
      const hourBuckets = Array.from({ length: 12 }, (_, idx) => {
        const startHour = idx * 2;
        const label =
          startHour === 0
            ? '12a'
            : startHour < 12
              ? `${startHour}a`
              : startHour === 12
                ? '12p'
                : `${startHour - 12}p`;
        return { label, seconds: 0 };
      });
      for (const s of todaySessions) {
        const h = getManilaParts(s.endTime).hour;
        const bIdx = Math.min(11, Math.floor(h / 2));
        hourBuckets[bIdx].seconds += s.durationSeconds;
      }
      return {
        filteredSessions: todaySessions,
        buckets: hourBuckets,
        rangeLabel: 'Today',
        periodYmds: [todayYmd],
      };
    }

    if (range === 'weekly') {
      const dayBuckets: Array<{ label: string; ymd: string; seconds: number }> = [];
      for (let i = 6; i >= 0; i--) {
        const d = makeManilaDate(nowParts.year, nowParts.month, nowParts.day - i, 12, 0, 0);
        dayBuckets.push({
          label: formatManilaDate(d, { weekday: 'short' }),
          ymd: toLocalYmd(d),
          seconds: 0,
        });
      }
      const allowed = new Set(dayBuckets.map((b) => b.ymd));
      const matched = sessions.filter((s) => allowed.has(toLocalYmd(new Date(s.endTime))));
      for (const s of matched) {
        const ymd = toLocalYmd(new Date(s.endTime));
        const bucket = dayBuckets.find((b) => b.ymd === ymd);
        if (bucket) bucket.seconds += s.durationSeconds;
      }
      return {
        filteredSessions: matched,
        buckets: dayBuckets,
        rangeLabel: 'Last 7 Days',
        periodYmds: dayBuckets.map((b) => b.ymd),
      };
    }

    if (range === 'monthly') {
      const year = nowParts.year;
      const month = nowParts.month;
      const daysInMonth = getManilaParts(makeManilaDate(year, month + 1, 0)).day;
      const dayBuckets = Array.from({ length: daysInMonth }, (_, idx) => {
        const d = makeManilaDate(year, month, idx + 1, 12, 0, 0);
        return {
          label: String(idx + 1),
          ymd: toLocalYmd(d),
          seconds: 0,
        };
      });
      const allowed = new Set(dayBuckets.map((b) => b.ymd));
      const matched = sessions.filter((s) => allowed.has(toLocalYmd(new Date(s.endTime))));
      for (const s of matched) {
        const ymd = toLocalYmd(new Date(s.endTime));
        const bucket = dayBuckets.find((b) => b.ymd === ymd);
        if (bucket) bucket.seconds += s.durationSeconds;
      }
      const elapsedYmds = dayBuckets
        .filter((b) => b.ymd <= todayYmd)
        .map((b) => b.ymd);

      return {
        filteredSessions: matched,
        buckets: dayBuckets,
        rangeLabel: formatManilaDate(now, { month: 'long', year: 'numeric' }),
        periodYmds: elapsedYmds.length > 0 ? elapsedYmds : [todayYmd],
      };
    }

    // Yearly
    const year = nowParts.year;
    const monthBuckets = Array.from({ length: 12 }, (_, mIdx) => ({
      label: formatManilaDate(makeManilaDate(year, mIdx + 1, 1, 12, 0, 0), {
        month: 'short',
      }),
      seconds: 0,
    }));
    const matched = sessions.filter((s) => getManilaParts(s.endTime).year === year);
    for (const s of matched) {
      const m = getManilaParts(s.endTime).month - 1;
      monthBuckets[m].seconds += s.durationSeconds;
    }

    const yearYmds: string[] = [];
    let dayOffset = 0;
    while (true) {
      const cursor = makeManilaDate(year, 1, 1 + dayOffset, 12, 0, 0);
      const cp = getManilaParts(cursor);
      const ymd = toLocalYmd(cursor);
      if (cp.year !== year || ymd > todayYmd) break;
      yearYmds.push(ymd);
      dayOffset += 1;
    }

    return {
      filteredSessions: matched,
      buckets: monthBuckets,
      rangeLabel: String(year),
      periodYmds: yearYmds.length > 0 ? yearYmds : [todayYmd],
    };
  }, [sessions, range, todayYmd]);

  const totalFocusSeconds = useMemo(
    () => filteredSessions.reduce((acc, s) => acc + s.durationSeconds, 0),
    [filteredSessions],
  );

  // Category/Project breakdown & Top Project + Top Task callout
  const { categoryBreakdown, topProject, topTask } = useMemo(() => {
    const projectMap = new Map<string, number>();
    const taskMap = new Map<string, { title: string; category: string; seconds: number }>();

    for (const s of filteredSessions) {
      const cat = s.category || 'General';
      projectMap.set(cat, (projectMap.get(cat) || 0) + s.durationSeconds);

      const tKey = `${s.taskTitle}::${cat}`;
      const prevTask = taskMap.get(tKey);
      taskMap.set(tKey, {
        title: s.taskTitle,
        category: cat,
        seconds: (prevTask?.seconds || 0) + s.durationSeconds,
      });
    }

    const projectsSorted = Array.from(projectMap.entries())
      .map(([name, seconds]) => ({ name, seconds }))
      .sort((a, b) => b.seconds - a.seconds);

    const tasksSorted = Array.from(taskMap.values()).sort((a, b) => b.seconds - a.seconds);

    return {
      categoryBreakdown: projectsSorted,
      topProject: projectsSorted[0] || null,
      topTask: tasksSorted[0] || null,
    };
  }, [filteredSessions]);

  // Combined Habit Completion Metrics for the selected period
  const { habitCompletionRate, habitSlotsCompleted, habitSlotsTotal, perHabitStats } =
    useMemo(() => {
      let totalSlots = 0;
      let doneSlots = 0;

      const list = habits.map((h) => {
        let completeCount = 0;
        let partialCount = 0;
        let earnedRatio = 0;
        let scheduledCount = 0;

        for (const ymd of periodYmds) {
          const scheduled = isHabitScheduledOnDate(h, ymd);
          if (scheduled) scheduledCount += 1;
          const st = getHabitDayStatus(h, ymd);
          if (st.status === 'complete') {
            completeCount += 1;
            earnedRatio += 1;
          } else if (st.status === 'partial') {
            partialCount += 1;
            earnedRatio += st.ratio;
          }
        }

        const denominator =
          h.frequency === 'times_per_week'
            ? Math.max(1, Math.round((periodYmds.length / 7) * (h.timesPerWeek || 3)))
            : h.frequency === 'weekly'
              ? Math.max(1, Math.round(periodYmds.length / 7))
              : scheduledCount;

        totalSlots += denominator;
        doneSlots += Math.min(denominator, Math.round(earnedRatio * 10) / 10);
        const pct =
          denominator > 0 ? Math.min(100, Math.round((earnedRatio / denominator) * 100)) : 0;

        return {
          habit: h,
          completeCount,
          partialCount,
          totalDays: denominator,
          pct,
        };
      });

      list.sort((a, b) => b.pct - a.pct);

      return {
        habitCompletionRate: totalSlots > 0 ? Math.round((doneSlots / totalSlots) * 100) : 0,
        habitSlotsCompleted: Math.round(doneSlots * 10) / 10,
        habitSlotsTotal: totalSlots,
        perHabitStats: list,
      };
    }, [habits, periodYmds]);

  const scientificStats = useMemo(
    () => computeScientificHabitAnalytics(habits, todayYmd),
    [habits, todayYmd],
  );

  // Task completion metrics across all folders
  const { totalTasks, completedTasks, completionRate, folderCompletion } = useMemo(() => {
    let total = 0;
    let completed = 0;
    const perFolder: Array<{ id: string; title: string; total: number; completed: number }> = [];

    for (const f of folders) {
      const activeList = f.tasks.filter((t) => !t.deletedAt);
      const fTotal = activeList.length;
      const fCompleted = activeList.filter((t) => t.status === 'completed').length;
      total += fTotal;
      completed += fCompleted;
      perFolder.push({ id: f.id, title: f.title, total: fTotal, completed: fCompleted });
    }

    return {
      totalTasks: total,
      completedTasks: completed,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      folderCompletion: perFolder,
    };
  }, [folders]);

  const maxBucketSeconds = Math.max(60, ...buckets.map((b) => b.seconds));

  return (
    <div className="space-y-6">
      {/* Range Selector Header */}
      <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Focus & Habit Analytics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Focus hours, top work, and habit consistency · {rangeLabel}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100/80 dark:bg-[#111318] rounded-lg border border-slate-200/60 dark:border-white/[0.06]">
          {(['daily', 'weekly', 'monthly', 'yearly'] as AnalyticsRange[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`min-h-[34px] px-3.5 py-1.5 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                range === r
                  ? 'bg-white dark:bg-[#242936] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Focus Time</span>
            <Clock className="w-4 h-4 text-blue-500" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatHoursMinutes(totalFocusSeconds)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{rangeLabel}</p>
        </div>

        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Sessions Logged</span>
            <BarChart3 className="w-4 h-4 text-blue-500" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {filteredSessions.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {filteredSessions.length === 1 ? 'Completed block' : 'Completed blocks'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Habit Completion Rate</span>
            <Flame className="w-4 h-4 text-emerald-500" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {habitCompletionRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {habitSlotsCompleted} of {habitSlotsTotal} daily targets met
          </p>
        </div>

        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Task Completion</span>
            <CheckCircle2 className="w-4 h-4 text-amber-500" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {completionRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {completedTasks} of {totalTasks} tasks done
          </p>
        </div>
      </div>

      {/* Most Tracked Project & Most Tracked Task Highlight */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400">
              <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Most Tracked Project ({rangeLabel})</span>
            </div>
            <p className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white truncate">
              {topProject ? topProject.name : 'No sessions yet'}
            </p>
          </div>
          {topProject && (
            <span className="font-mono tabular-nums text-lg font-semibold text-blue-600 dark:text-blue-400 shrink-0">
              {formatHoursMinutes(topProject.seconds)}
            </span>
          )}
        </div>

        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400">
              <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Most Tracked Task ({rangeLabel})</span>
            </div>
            <p className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white truncate">
              {topTask ? topTask.title : 'No sessions yet'}
            </p>
            {topTask && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {topTask.category}
              </p>
            )}
          </div>
          {topTask && (
            <span className="font-mono tabular-nums text-lg font-semibold text-blue-600 dark:text-blue-400 shrink-0">
              {formatHoursMinutes(topTask.seconds)}
            </span>
          )}
        </div>
      </div>

      {/* Focus Trend Bar Chart */}
      <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Tracked Focus Time ({rangeLabel})
          </h3>
          {hoveredBucket !== null && buckets[hoveredBucket] && (
            <span className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400">
              {buckets[hoveredBucket].label}: {formatHoursMinutes(buckets[hoveredBucket].seconds)}
            </span>
          )}
        </div>

        <div className="h-52 flex items-end gap-1.5 sm:gap-2 pt-4 border-b border-slate-200/80 dark:border-white/[0.07]">
          {buckets.map((bucket, idx) => {
            const pct = Math.max(
              bucket.seconds > 0 ? 6 : 2,
              Math.round((bucket.seconds / maxBucketSeconds) * 100),
            );
            return (
              <div
                key={`${bucket.label}-${idx}`}
                onMouseEnter={() => setHoveredBucket(idx)}
                onMouseLeave={() => setHoveredBucket(null)}
                className="flex-1 h-full flex flex-col justify-end items-center group"
              >
                <div
                  style={{ height: `${pct}%` }}
                  className={`w-full max-w-[32px] rounded-t-md transition-colors ${
                    bucket.seconds > 0
                      ? 'bg-blue-600 dark:bg-blue-500 group-hover:bg-blue-500 dark:group-hover:bg-blue-400'
                      : 'bg-slate-100 dark:bg-[#1D212B]'
                  }`}
                />
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex items-center gap-1.5 sm:gap-2">
          {buckets.map((bucket, idx) => (
            <div
              key={`lbl-${bucket.label}-${idx}`}
              className="flex-1 text-center text-[10px] text-slate-500 dark:text-slate-500 tabular-nums truncate"
            >
              {range === 'monthly' && idx % 3 !== 0 ? '' : bucket.label}
            </div>
          ))}
        </div>
      </div>

      {/* Breakdowns: Project Focus Time + Habit Completion + Task Completion */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <FolderKanban className="w-4 h-4 text-blue-500" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Focus by Project
            </h3>
          </div>

          {categoryBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6">
              No sessions yet
            </p>
          ) : (
            <div className="space-y-3.5">
              {categoryBreakdown.map((item) => {
                const share =
                  totalFocusSeconds > 0
                    ? Math.round((item.seconds / totalFocusSeconds) * 100)
                    : 0;
                return (
                  <div key={item.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {item.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {formatHoursMinutes(item.seconds)} · {share}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-[#111318] overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full"
                        style={{ width: `${Math.max(3, share)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Flame className="w-4 h-4 text-emerald-500" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Habit Completion ({rangeLabel})
            </h3>
          </div>

          {perHabitStats.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6">
              No habits yet
            </p>
          ) : (
            <div className="space-y-3.5">
              {perHabitStats.map(({ habit, completeCount, partialCount, totalDays, pct }) => {
                const hex = getHabitColorHex(habit.accent);
                return (
                  <div key={habit.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200 truncate">
                        <HabitIconGlyph
                          name={habit.icon}
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: hex }}
                        />
                        <span className="truncate">{habit.title}</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {completeCount}/{totalDays}
                        {partialCount > 0 ? ` (+${partialCount} partial)` : ''} · {pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-[#111318] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct > 0 ? Math.max(3, pct) : 0}%`,
                          backgroundColor: hex,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 className="w-4 h-4 text-amber-500" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Task Completion by Project
            </h3>
          </div>

          {folderCompletion.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6">
              No projects yet
            </p>
          ) : (
            <div className="space-y-3.5">
              {folderCompletion.map((folder) => {
                const pct =
                  folder.total > 0 ? Math.round((folder.completed / folder.total) * 100) : 0;
                return (
                  <div key={folder.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {folder.title}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {folder.completed}/{folder.total} · {pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-[#111318] overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full"
                        style={{ width: `${folder.total > 0 ? Math.max(2, pct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Scientific Habit Consistency & Improvement Metrics */}
      <section
        aria-label="Habit Consistency and Scientific Insights"
        className="space-y-5 pt-2"
      >
        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Activity className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Scientific Habit Consistency &amp; Improvement
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Rolling adherence windows, momentum direction, recovery resilience, and planned vs.
                actual timing
              </p>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium tabular-nums ${
              scientificStats.trend.direction === 'improving'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : scientificStats.trend.direction === 'dipping'
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  : 'border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#13161D] text-slate-600 dark:text-slate-300'
            }`}
          >
            {scientificStats.trend.direction === 'improving' ? (
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : scientificStats.trend.direction === 'dipping' ? (
              <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {scientificStats.trend.direction === 'improving'
                ? 'Improving'
                : scientificStats.trend.direction === 'dipping'
                  ? 'Dipping'
                  : 'Steady'}
              {scientificStats.trend.hasBaseline
                ? ` (${scientificStats.trend.delta7Pct >= 0 ? '+' : ''}${scientificStats.trend.delta7Pct}% vs prior 7d)`
                : ' (Building baseline)'}
            </span>
          </div>
        </div>

        {/* Rolling Completion Rates + Bounce Back + Schedule Timing */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {/* 1. Rolling Completion Rate (7d, 30d, All-Time) */}
          <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Rolling Completion Rate
              </h3>
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                Includes partial credit
              </span>
            </div>

            <div className="space-y-3">
              {[
                { label: '7-Day Rolling', data: scientificStats.rolling7d },
                { label: '30-Day Rolling', data: scientificStats.rolling30d },
                { label: 'All-Time Rolling', data: scientificStats.rollingAllTime },
              ].map((win) => (
                <div key={win.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-600 dark:text-slate-300 font-medium">
                      {win.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-white font-semibold">
                      {win.data.pct}%{' '}
                      <span className="font-normal text-slate-400 dark:text-slate-500">
                        ({win.data.completedUnits}/{win.data.scheduledUnits})
                      </span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-[#111318] overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{ width: `${win.data.pct > 0 ? Math.max(3, win.data.pct) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Bounce Back / Recovery Rate & Trend */}
          <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Bounce-Back Recovery
              </h3>
              <RotateCcw className="w-4 h-4 text-blue-500" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-slate-50/70 dark:bg-[#13161D] border border-slate-200/60 dark:border-white/[0.06] p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Next-Day Recovery
                </p>
                <p className="mt-1 font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white">
                  {scientificStats.recovery.immediateRecoveryPct !== null
                    ? `${scientificStats.recovery.immediateRecoveryPct}%`
                    : '—'}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                  {scientificStats.recovery.totalMisses > 0
                    ? `${scientificStats.recovery.immediateRecoveries}/${scientificStats.recovery.totalMisses} misses`
                    : 'No misses yet'}
                </p>
              </div>

              <div className="rounded-lg bg-slate-50/70 dark:bg-[#13161D] border border-slate-200/60 dark:border-white/[0.06] p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Avg Recovery Time
                </p>
                <p className="mt-1 font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white">
                  {scientificStats.recovery.avgRecoveryDays !== null
                    ? `${scientificStats.recovery.avgRecoveryDays}d`
                    : '—'}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                  Days until resumed
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between pt-1 border-t border-slate-100 dark:border-white/[0.05]">
              <span>14-Day Momentum</span>
              <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                {scientificStats.trend.recent14Pct}% vs {scientificStats.trend.prior14Pct}% (
                {scientificStats.trend.delta14Pct >= 0 ? '+' : ''}
                {scientificStats.trend.delta14Pct}%)
              </span>
            </div>
          </div>

          {/* 3. Schedule Timing Consistency (Planned vs Actual) */}
          <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Schedule Timing Consistency
              </h3>
              <Timer className="w-4 h-4 text-violet-500" aria-hidden="true" />
            </div>

            {scientificStats.timing.sampleCount === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 leading-relaxed">
                Add a scheduled clock time to a habit or routine to measure planned vs. actual
                completion offset.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-slate-50/70 dark:bg-[#13161D] border border-slate-200/60 dark:border-white/[0.06] p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Avg Time Offset
                    </p>
                    <p className="mt-1 font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white">
                      ±{scientificStats.timing.avgAbsDiffMinutes}m
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                      Bias:{' '}
                      {(scientificStats.timing.avgSignedDiffMinutes ?? 0) >= 0
                        ? `+${scientificStats.timing.avgSignedDiffMinutes}m later`
                        : `${Math.abs(scientificStats.timing.avgSignedDiffMinutes ?? 0)}m early`}
                    </p>
                  </div>

                  <div className="rounded-lg bg-slate-50/70 dark:bg-[#13161D] border border-slate-200/60 dark:border-white/[0.06] p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      On-Time Rate
                    </p>
                    <p className="mt-1 font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white">
                      {scientificStats.timing.onTimeRatePct}%
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                      Within ±30m of plan
                    </p>
                  </div>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between pt-1 border-t border-slate-100 dark:border-white/[0.05]">
                  <span>Timed Logs Analyzed</span>
                  <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                    {scientificStats.timing.sampleCount}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Routine Adherence by Time of Day + Longest vs Current Streak */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Routine Adherence Breakdown */}
          <div className="lg:col-span-5 bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Routine Adherence by Time of Day
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Last 30 days across morning, daytime, evening, and night routines
              </p>
            </div>

            {scientificStats.routineAdherence.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                No scheduled habits or routines yet.
              </p>
            ) : (
              <div className="space-y-3.5">
                {scientificStats.routineAdherence.map((lane) => (
                  <div key={lane.timeOfDay} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {lane.label}
                      </span>
                      <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                        {lane.bestActiveStreak > 0 && (
                          <span
                            className={`inline-flex items-center gap-0.5 text-[11px] ${
                              lane.hasHotStreak
                                ? 'text-amber-500 font-semibold'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            <Flame
                              className={`w-3 h-3 ${lane.hasHotStreak ? 'fill-current' : ''}`}
                            />
                            {lane.bestActiveStreak}d
                          </span>
                        )}
                        <span className="text-slate-500 dark:text-slate-400">
                          {lane.completedCount}/{lane.scheduledCount} · {lane.pct}%
                        </span>
                      </div>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-[#111318] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-500"
                        style={{ width: `${lane.pct > 0 ? Math.max(3, lane.pct) : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Longest Streak vs Current Streak & Individual Routine Streaks */}
          <div className="lg:col-span-7 bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Longest vs. Current Streak &amp; Routine Momentum
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Overall streak vs. all-time record, plus individual time-of-day routine streaks
              </p>
            </div>

            {scientificStats.habitComparisons.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                Create a habit to track streak comparisons.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {scientificStats.habitComparisons.map((row) => {
                  const hex = getHabitColorHex(row.habit.accent);
                  const ratioToBest =
                    row.bestStreak > 0
                      ? Math.min(100, Math.round((row.currentStreak / row.bestStreak) * 100))
                      : 0;
                  const isRecord = row.currentStreak > 0 && row.currentStreak >= row.bestStreak;

                  return (
                    <div key={`cmp-${row.habit.id}`} className="py-3 first:pt-0 last:pb-0 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <HabitIconGlyph
                            name={row.habit.icon}
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: hex }}
                          />
                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {row.habit.title}
                          </span>
                          {row.partialCount30d > 0 && (
                            <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                              · {row.partialCount30d} partial (30d)
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              row.isHot ? 'text-amber-500' : 'text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <Flame className={`w-3 h-3 ${row.isHot ? 'fill-current' : ''}`} />
                            {row.currentStreak}d now
                          </span>
                          <span className="text-slate-400 dark:text-slate-500">
                            Best: {row.bestStreak}d
                          </span>
                          {isRecord && (
                            <span className="text-[10px] font-sans font-semibold text-emerald-600 dark:text-emerald-400">
                              Record
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#111318] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${row.currentStreak > 0 ? Math.max(4, ratioToBest) : 0}%`,
                            backgroundColor: hex,
                          }}
                        />
                      </div>

                      {row.slotStreaks.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {row.slotStreaks.map((ss) => (
                            <span
                              key={`cmp-slot-${row.habit.id}-${ss.slot.id}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-50 dark:bg-[#13161D] border border-slate-200/70 dark:border-white/[0.06] text-[11px]"
                            >
                              <span className="text-slate-600 dark:text-slate-300">
                                {ss.slot.label}:
                              </span>
                              <span
                                className={`inline-flex items-center gap-0.5 font-mono tabular-nums font-semibold ${
                                  ss.isHot ? 'text-amber-500' : 'text-slate-700 dark:text-slate-200'
                                }`}
                              >
                                <Flame className={`w-2.5 h-2.5 ${ss.isHot ? 'fill-current' : ''}`} />
                                {ss.currentStreak}d
                                {ss.isHot ? ' Hot' : ''}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                                (best {ss.bestStreak}d)
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Work Speed: Actual vs. Planned Duration */}
      {(() => {
        type SpeedItem = {
          id: string;
          title: string;
          plannedMin: number;
          actualMin: number;
          varianceMin: number;
          date: string;
          sourceLabel: string;
        };

        const taskPlannedMap = new Map<string, { plannedMin: number; title: string }>();
        const representedTaskIds = new Set<string>();
        const items: SpeedItem[] = [];

        for (const f of folders) {
          for (const t of f.tasks) {
            if (t.deletedAt) continue;
            if (typeof t.plannedDurationMin === 'number' && t.plannedDurationMin > 0) {
              taskPlannedMap.set(t.id, { plannedMin: t.plannedDurationMin, title: t.title });
              taskPlannedMap.set(`${t.source}:${t.id}`, {
                plannedMin: t.plannedDurationMin,
                title: t.title,
              });
            }
          }
        }

        for (const s of sessions) {
          const matched = s.taskId ? taskPlannedMap.get(s.taskId) : undefined;
          const planned =
            typeof s.plannedDurationMin === 'number' && s.plannedDurationMin > 0
              ? s.plannedDurationMin
              : matched?.plannedMin || 0;
          if (planned <= 0 || s.durationSeconds <= 0) continue;
          const actual = Math.round((s.durationSeconds / 60) * 10) / 10;
          representedTaskIds.add(s.taskId);
          items.push({
            id: s.id,
            title: s.taskTitle,
            plannedMin: Math.round(planned),
            actualMin: actual,
            varianceMin: Math.round((actual - planned) * 10) / 10,
            date: toYmdDate(s.startTime || s.endTime),
            sourceLabel: 'Timer',
          });
        }

        for (const f of folders) {
          for (const t of f.tasks) {
            if (t.deletedAt) continue;
            if (
              representedTaskIds.has(t.id) ||
              representedTaskIds.has(`${t.source}:${t.id}`)
            ) {
              continue;
            }
            if (
              typeof t.plannedDurationMin === 'number' &&
              t.plannedDurationMin > 0 &&
              typeof t.durationMin === 'number' &&
              t.durationMin > 0
            ) {
              const planned = Math.round(t.plannedDurationMin);
              const actual = Math.round(t.durationMin * 10) / 10;
              items.push({
                id: t.id,
                title: t.title,
                plannedMin: planned,
                actualMin: actual,
                varianceMin: Math.round((actual - planned) * 10) / 10,
                date: toYmdDate(t.completedAt || t.plannedDate || t.updatedAt),
                sourceLabel: 'Task',
              });
            }
          }
        }

        items.sort((a, b) => b.date.localeCompare(a.date));

        const totalPlanned = items.reduce((acc, i) => acc + i.plannedMin, 0);
        const totalActual = items.reduce((acc, i) => acc + i.actualMin, 0);
        const paceRatio =
          totalPlanned > 0 ? Math.round((totalActual / totalPlanned) * 100) : 0;
        const avgPlanned =
          items.length > 0 ? Math.round((totalPlanned / items.length) * 10) / 10 : 0;
        const avgActual =
          items.length > 0 ? Math.round((totalActual / items.length) * 10) / 10 : 0;
        const netDelta = Math.round((totalActual - totalPlanned) * 10) / 10;
        const fasterCount = items.filter((i) => i.actualMin < i.plannedMin * 0.95).length;
        const onTimeCount = items.filter(
          (i) => i.actualMin >= i.plannedMin * 0.95 && i.actualMin <= i.plannedMin * 1.05,
        ).length;
        const slowerCount = items.filter((i) => i.actualMin > i.plannedMin * 1.05).length;
        const displayItems = items.slice(0, 8);
        const maxBarVal = Math.max(
          1,
          ...displayItems.map((i) => Math.max(i.plannedMin, i.actualMin)),
        );

        return (
          <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden dark:border-white/[0.07] dark:bg-[#171A21]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <Zap className="h-4 w-4 text-blue-500" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Work Speed: Planned vs. Actual Duration
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    See how fast you finish compared to the duration you planned
                  </p>
                </div>
              </div>
              {items.length > 0 && (
                <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-slate-300 dark:bg-slate-600" />
                    Planned
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                    Faster / On Time
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
                    Over Planned
                  </span>
                </div>
              )}
            </div>

            {items.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Set a Planned Duration on a task and log a focus session to compare your actual work speed.
              </div>
            ) : (
              <div className="p-5 space-y-5">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 dark:border-white/[0.06] dark:bg-[#111318]">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Avg Pace Ratio
                    </p>
                    <p
                      className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                        paceRatio <= 100
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {paceRatio}%
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {paceRatio < 95
                        ? 'Faster than planned'
                        : paceRatio <= 105
                          ? 'Right on schedule'
                          : 'Longer than planned'}
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 dark:border-white/[0.06] dark:bg-[#111318]">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Avg Planned vs Actual
                    </p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
                      {avgActual}m{' '}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        / {avgPlanned}m
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Across {items.length} tracked {items.length === 1 ? 'item' : 'items'}
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 dark:border-white/[0.06] dark:bg-[#111318]">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Speed Breakdown
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      <span className="text-emerald-600 dark:text-emerald-400">{fasterCount} fast</span>
                      {' · '}
                      <span className="text-blue-600 dark:text-blue-400">{onTimeCount} on</span>
                      {' · '}
                      <span className="text-amber-600 dark:text-amber-400">{slowerCount} over</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      ±5% counts as on time
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 dark:border-white/[0.06] dark:bg-[#111318]">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Net Time Delta
                    </p>
                    <p
                      className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                        netDelta <= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {netDelta > 0 ? `+${netDelta}m` : `${netDelta}m`}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {netDelta <= 0 ? 'Time saved vs plan' : 'Overrun vs plan'}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {displayItems.map((item) => {
                    const plannedPct = Math.max(4, Math.round((item.plannedMin / maxBarVal) * 100));
                    const actualPct = Math.max(4, Math.round((item.actualMin / maxBarVal) * 100));
                    const isOver = item.actualMin > item.plannedMin * 1.05;
                    return (
                      <div key={item.id} className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                              {item.title}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {item.date || item.sourceLabel}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums shrink-0">
                            <span className="text-slate-500 dark:text-slate-400">
                              Plan {item.plannedMin}m
                            </span>
                            <span className="text-slate-300 dark:text-slate-600">→</span>
                            <span
                              className={
                                isOver
                                  ? 'font-semibold text-amber-600 dark:text-amber-400'
                                  : 'font-semibold text-emerald-600 dark:text-emerald-400'
                              }
                            >
                              {item.actualMin}m ({item.varianceMin > 0 ? '+' : ''}
                              {item.varianceMin}m)
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/[0.05] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-slate-300 dark:bg-slate-600 transition-all"
                              style={{ width: `${plannedPct}%` }}
                            />
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/[0.05] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isOver ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${actualPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        );
      })()}

      {/* Spreadsheet Compilation Summary (Today, 7d, 14d, 30d, All Time) */}
      <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden dark:border-white/[0.07] dark:bg-[#171A21]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Spreadsheet Compilation Summary
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Live totals matching your Candence_Logger workbook rollup tab
              </p>
            </div>
          </div>
          {onOpenExport && (
            <button
              type="button"
              onClick={onOpenExport}
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-600 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
            >
              Open Excel Export
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-[#111318] dark:text-slate-400">
              <tr>
                <th className="px-4 py-2.5 font-medium">Window</th>
                <th className="px-4 py-2.5 font-medium text-right">Tasks Completed</th>
                <th className="px-4 py-2.5 font-medium text-right">Habits Logged</th>
                <th className="px-4 py-2.5 font-medium text-right">Procrastinations</th>
                <th className="px-4 py-2.5 font-medium text-right">Hours Tracked</th>
                <th className="px-4 py-2.5 font-medium text-right">Avg Delay (Days)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.05]">
              {(
                [
                  ['Daily (Today)', todayYmd],
                  ['Weekly (Last 7d)', getLocalOffsetYmd(-6)],
                  ['Biweekly (Last 14d)', getLocalOffsetYmd(-13)],
                  ['Monthly (Last 30d)', getLocalOffsetYmd(-29)],
                  ['All Time', ''],
                ] as const
              ).map(([label, startYmd]) => {
                const inWin = (d: string) => !startYmd || (d >= startYmd && d <= todayYmd);

                let tasksDone = 0;
                let taskDurationMin = 0;
                for (const f of folders) {
                  for (const t of f.tasks) {
                    if (t.deletedAt) continue;
                    const tDate =
                      (t.completedAt ? toYmdDate(t.completedAt) : '') ||
                      toYmdDate(t.due) ||
                      '';
                    if (t.status === 'completed' && inWin(tDate)) {
                      tasksDone += 1;
                      if (typeof t.durationMin === 'number' && t.durationMin > 0) {
                        taskDurationMin += t.durationMin;
                      }
                    }
                  }
                }

                let habitsLogged = 0;
                for (const h of habits) {
                  for (const [dKey, entry] of Object.entries(h.completions || {})) {
                    if (!inWin(dKey)) continue;
                    const isRoutine = Boolean(h.routineSlots && h.routineSlots.length > 0);
                    const hasProgress =
                      h.habitType === 'measurable'
                        ? (entry.value ?? 0) > 0
                        : isRoutine
                          ? (entry.slotIds?.length ?? 0) > 0
                          : true;
                    if (hasProgress) habitsLogged += 1;
                  }
                }

                const winPrc = procrastinations.filter((p) => inWin(toYmdDate(p.dateLogged)));
                const avgDelay =
                  winPrc.length > 0
                    ? Math.round(
                        (winPrc.reduce((acc, p) => acc + (p.daysDelayed || 0), 0) / winPrc.length) *
                          10,
                      ) / 10
                    : 0;

                const winSessions = sessions.filter((s) =>
                  inWin(toLocalYmd(new Date(s.endTime))),
                );
                const sessionHours =
                  winSessions.reduce((acc, s) => acc + s.durationSeconds, 0) / 3600;
                const totalHours = sessionHours > 0 ? sessionHours : taskDurationMin / 60;

                return (
                  <tr key={label} className="text-slate-700 dark:text-slate-300">
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {label}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-blue-500">
                      {tasksDone}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-500">
                      {habitsLogged}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-amber-500">
                      {winPrc.length}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {totalHours.toFixed(1)}h
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {winPrc.length > 0 ? `${avgDelay}d` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Procrastination Log Section */}
      <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden dark:border-white/[0.07] dark:bg-[#171A21]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="h-4 w-4 text-amber-500" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Procrastination &amp; Delay Log
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Auto-captured whenever a task is postponed or logged manually ({procrastinations.length} entries)
              </p>
            </div>
          </div>
          {onAddProcrastination && (
            <button
              type="button"
              onClick={onAddProcrastination}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Delay
            </button>
          )}
        </div>

        {procrastinations.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No delays logged yet. Rescheduling a task to a later date will prompt you automatically.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-[#111318] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2 font-medium">ID</th>
                  <th className="px-4 py-2 font-medium">Logged</th>
                  <th className="px-4 py-2 font-medium">Time (Start → End)</th>
                  <th className="px-4 py-2 font-medium">Task Name</th>
                  <th className="px-4 py-2 font-medium">Category</th>
                  <th className="px-4 py-2 font-medium">Old → New</th>
                  <th className="px-4 py-2 font-medium text-right">Delay</th>
                  <th className="px-4 py-2 font-medium">Reason / Trigger</th>
                  <th className="px-4 py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.05]">
                {[...procrastinations]
                  .sort((a, b) => b.dateLogged.localeCompare(a.dateLogged))
                  .map((entry) => (
                    <tr key={entry.id} className="text-slate-700 dark:text-slate-300">
                      <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">{entry.recordId}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">{entry.dateLogged}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap text-slate-500 dark:text-slate-400">
                        {entry.startTime || entry.endTime ? (
                          <>
                            {entry.startTime || '--:--'} → {entry.endTime || '--:--'}
                            {typeof entry.durationMin === 'number' ? ` (${entry.durationMin}m)` : ''}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100 max-w-[200px] truncate">
                        {entry.taskName}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{entry.category}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">
                        {entry.oldPlannedDate} → {entry.newPlannedDate}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-amber-500 whitespace-nowrap">
                        {entry.daysDelayed > 0 ? `+${entry.daysDelayed}d` : `${entry.daysDelayed}d`}
                      </td>
                      <td className="px-4 py-2.5 max-w-[180px] truncate">{entry.reason}</td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {onEditProcrastination && (
                            <button
                              type="button"
                              onClick={() => onEditProcrastination(entry)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
                              aria-label="Edit delay entry"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {onDeleteProcrastination && (
                            <button
                              type="button"
                              onClick={() => onDeleteProcrastination(entry.id)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                              aria-label="Delete delay entry"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
