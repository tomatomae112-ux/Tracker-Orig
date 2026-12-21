import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FolderArchive,
  Plus,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Habit,
  ProcrastinationEntry,
  ProjectFolder,
  SessionRecord,
} from '../types';
import {
  CANDENCE_LOGGER_HEADERS_17,
  CANDENCE_LOGGER_HEADERS_EXTENDED,
  CANDENCE_LOGGER_HEADERS_FULL,
  ExportColumnMode,
  buildCandenceLoggerRows,
  buildRow5Tsv,
  exportCandenceLoggerXlsx,
  formatRowArray,
} from '../services/excelExport';
import { getLocalOffsetYmd, getLocalTodayYmd } from '../utils/time';

interface ExcelExportPanelProps {
  folders: ProjectFolder[];
  habits: Habit[];
  procrastinations: ProcrastinationEntry[];
  sessions: SessionRecord[];
  categories: string[];
  onAddCategory: (name: string) => void;
  onRemoveCategory: (name: string) => void;
  onDownloadJsonBackup: () => void;
  onRestoreJsonBackup: (file: File) => void;
  onOpenAddProcrastination: () => void;
  onNotify?: (type: 'success' | 'info' | 'error', title: string, detail: string) => void;
}

type DatePreset = 'today' | '7d' | '14d' | '30d' | 'all' | 'custom';

export const ExcelExportPanel: React.FC<ExcelExportPanelProps> = ({
  folders,
  habits,
  procrastinations,
  sessions,
  categories,
  onAddCategory,
  onRemoveCategory,
  onDownloadJsonBackup,
  onRestoreJsonBackup,
  onOpenAddProcrastination,
  onNotify,
}) => {
  const today = getLocalTodayYmd();
  const [preset, setPreset] = useState<DatePreset>('30d');
  const [customStart, setCustomStart] = useState(getLocalOffsetYmd(-29));
  const [customEnd, setCustomEnd] = useState(today);
  const [includeTasks, setIncludeTasks] = useState(true);
  const [includeHabits, setIncludeHabits] = useState(true);
  const [includeTodayHabits, setIncludeTodayHabits] = useState(true);
  const [includeProcrastinations, setIncludeProcrastinations] = useState(true);
  const [includeCompletedTasks, setIncludeCompletedTasks] = useState(true);
  const [columnMode, setColumnMode] = useState<ExportColumnMode>('full');
  const [copiedTsv, setCopiedTsv] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const { startDate, endDate } = useMemo(() => {
    switch (preset) {
      case 'today':
        return { startDate: today, endDate: today };
      case '7d':
        return { startDate: getLocalOffsetYmd(-6), endDate: today };
      case '14d':
        return { startDate: getLocalOffsetYmd(-13), endDate: today };
      case '30d':
        return { startDate: getLocalOffsetYmd(-29), endDate: today };
      case 'custom':
        return { startDate: customStart || undefined, endDate: customEnd || undefined };
      case 'all':
      default:
        return { startDate: undefined, endDate: undefined };
    }
  }, [preset, today, customStart, customEnd]);

  const rows = useMemo(
    () =>
      buildCandenceLoggerRows({
        folders,
        habits,
        procrastinations,
        sessions,
        startDate,
        endDate,
        includeTasks,
        includeHabits,
        includeTodayHabits,
        includeProcrastinations,
        includeCompletedTasks,
        columnMode,
      }),
    [
      folders,
      habits,
      procrastinations,
      sessions,
      startDate,
      endDate,
      includeTasks,
      includeHabits,
      includeTodayHabits,
      includeProcrastinations,
      includeCompletedTasks,
      columnMode,
    ],
  );

  const taskRowCount = rows.filter((r) => r.recordType === 'Task').length;
  const habitRowCount = rows.filter((r) => r.recordType === 'Habit').length;
  const prcRowCount = rows.filter((r) => r.recordType === 'Procrastination').length;

  const activeHeaders =
    columnMode === 'full'
      ? CANDENCE_LOGGER_HEADERS_FULL
      : columnMode === 'extended19'
        ? CANDENCE_LOGGER_HEADERS_EXTENDED
        : CANDENCE_LOGGER_HEADERS_17;

  const handleExportXlsx = () => {
    try {
      const filename = exportCandenceLoggerXlsx(rows, columnMode);
      onNotify?.(
        'success',
        'Excel workbook exported',
        `Saved ${filename} with ${rows.length} rows on sheet "Candence_Logger".`,
      );
    } catch {
      onNotify?.('error', 'Export failed', 'Could not generate the .xlsx file offline.');
    }
  };

  const handleCopyTsv = async () => {
    try {
      const tsv = buildRow5Tsv(rows, columnMode);
      await navigator.clipboard.writeText(tsv);
      setCopiedTsv(true);
      setTimeout(() => setCopiedTsv(false), 2000);
      onNotify?.(
        'success',
        'Copied Row-5 paste data',
        `${rows.length} tab-separated rows ready to paste into Row 5 of Google Sheets.`,
      );
    } catch {
      onNotify?.('error', 'Copy failed', 'Clipboard access is unavailable in this browser.');
    }
  };

  const handleAddCatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategory.trim();
    if (!trimmed) return;
    onAddCategory(trimmed);
    setNewCategory('');
  };

  return (
    <div className="space-y-5">
      {/* Main Export Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#171a21]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Excel Export — <span className="font-mono text-emerald-500">Candence_Logger</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                100% offline SheetJS export with dates as{' '}
                <code className="font-mono">YYYY-MM-DD</code>, times as{' '}
                <code className="font-mono">HH:MM</code> (24h), and{' '}
                <code className="font-mono">Routed?</code> set to <code className="font-mono">No</code>.
                Every habit log exports immediately as its own row with Start/End Date &amp; Time.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAddProcrastination}
              className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-500/20 dark:text-amber-300"
            >
              + Log Delay
            </button>
            <button
              type="button"
              onClick={handleCopyTsv}
              disabled={rows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-200 dark:hover:bg-white/[0.06]"
            >
              {copiedTsv ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedTsv ? 'Copied' : 'Copy Row 5 TSV'}
            </button>
            <button
              type="button"
              onClick={handleExportXlsx}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
            >
              <Download className="h-3.5 w-3.5" />
              Export .xlsx
            </button>
          </div>
        </div>

        {/* Date Range Presets */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {(
            [
              ['today', 'Today'],
              ['7d', 'Last 7d'],
              ['14d', 'Last 14d'],
              ['30d', 'Last 30d'],
              ['all', 'All Time'],
              ['custom', 'Custom'],
            ] as [DatePreset, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPreset(id)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                preset === id
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-white/[0.07] dark:bg-[#111318] dark:text-slate-400 dark:hover:bg-white/[0.05]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              From
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-900 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              To
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-900 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
              />
            </label>
          </div>
        )}

        {/* Filters & Folder/Tags Mode */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2 dark:border-white/[0.07]">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Include Record Types
            </p>
            <div className="flex flex-wrap gap-3 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeTasks}
                  onChange={(e) => setIncludeTasks(e.target.checked)}
                  className="accent-emerald-500"
                />
                Tasks ({taskRowCount})
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeHabits}
                  onChange={(e) => setIncludeHabits(e.target.checked)}
                  className="accent-emerald-500"
                />
                Habits ({habitRowCount})
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeProcrastinations}
                  onChange={(e) => setIncludeProcrastinations(e.target.checked)}
                  className="accent-emerald-500"
                />
                Procrastination ({prcRowCount})
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeCompletedTasks}
                  onChange={(e) => setIncludeCompletedTasks(e.target.checked)}
                  className="accent-emerald-500"
                />
                Completed Tasks
              </label>
              <label
                className="inline-flex cursor-pointer items-center gap-1.5 text-slate-500 dark:text-slate-400"
                title="Finished habits always export immediately; toggle this to include in-progress habits from today."
              >
                <input
                  type="checkbox"
                  checked={includeTodayHabits}
                  onChange={(e) => setIncludeTodayHabits(e.target.checked)}
                  className="accent-emerald-500"
                />
                Include in-progress habits from today
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Excel Column Layout
            </p>
            <select
              value={columnMode}
              onChange={(e) => setColumnMode(e.target.value as ExportColumnMode)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
            >
              <option value="full">
                26 Columns (Priority → Start Date → Start Time → End Date → End Time → Planned → Actual → ...)
              </option>
              <option value="extended19">
                21 Columns (Core 19 A–S + Folder &amp; Tags in T–U)
              </option>
              <option value="strict17_with_meta_notes">
                Compact 19 Columns A–S (append Folder &amp; Tags into Action / Notes)
              </option>
              <option value="strict17">
                Compact 19 Columns A–S only (Priority → Start Date/Time → End Date/Time)
              </option>
            </select>
          </div>
        </div>

        {/* Summary Counts */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            ['Total Rows', rows.length, 'text-slate-900 dark:text-slate-100'],
            ['Tasks', taskRowCount, 'text-blue-500'],
            ['Habits', habitRowCount, 'text-emerald-500'],
            ['Delays', prcRowCount, 'text-amber-500'],
          ].map(([label, val, color]) => (
            <div
              key={label as string}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/[0.06] dark:bg-[#111318]"
            >
              <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {label}
              </div>
              <div className={`font-mono text-lg font-semibold ${color}`}>{val}</div>
            </div>
          ))}
        </div>

        {/* Preview Table */}
        <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 dark:border-white/[0.07]">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-500 dark:border-white/[0.07] dark:bg-[#111318] dark:text-slate-400">
            <span>Preview (first 12 of {rows.length} rows)</span>
            <span className="font-mono">{activeHeaders.length} columns</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-white/[0.06] dark:bg-[#111318]/70 dark:text-slate-400">
                <tr>
                  {activeHeaders.map((header) => (
                    <th key={header} className="whitespace-nowrap px-2.5 py-2 font-medium">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.05]">
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={activeHeaders.length}
                      className="px-3 py-6 text-center text-slate-500 dark:text-slate-400"
                    >
                      No records match the selected date range and filters.
                    </td>
                  </tr>
                ) : (
                  rows.slice(0, 12).map((row, idx) => {
                    const cells = formatRowArray(row, columnMode);
                    return (
                      <tr key={`${row.recordId}-${idx}`} className="text-slate-700 dark:text-slate-300">
                        {cells.map((cell, cIdx) => {
                          const hdr = activeHeaders[cIdx];
                          const isMono =
                            hdr === 'Record ID' ||
                            hdr === 'Date' ||
                            hdr === 'Start Date' ||
                            hdr === 'Start Time' ||
                            hdr === 'End Date' ||
                            hdr === 'End Time' ||
                            hdr === 'Planned Duration (Min)' ||
                            hdr === 'Actual Duration (Min)' ||
                            hdr === 'Habit Count' ||
                            hdr === 'Habit Target' ||
                            hdr === 'Old Planned Date' ||
                            hdr === 'New Planned Date' ||
                            hdr === 'Due Date' ||
                            hdr === 'Completed Date' ||
                            hdr === 'Routed?' ||
                            hdr === 'Year' ||
                            hdr === 'Month';
                          const isLong =
                            hdr === 'Title / Name' || hdr === 'Reason / Trigger' || hdr === 'Action / Notes';
                          return (
                            <td
                              key={`${idx}-${hdr}`}
                              className={`px-2.5 py-1.5 ${
                                isLong ? 'max-w-[190px] truncate' : 'whitespace-nowrap'
                              } ${isMono ? 'font-mono text-[10px]' : ''} ${
                                hdr === 'Title / Name'
                                  ? 'font-medium text-slate-900 dark:text-slate-100'
                                  : ''
                              }`}
                              title={cell !== '' ? String(cell) : undefined}
                            >
                              {cell === '' ? '—' : String(cell)}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* JSON Backup & Restore */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#171a21]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-500">
              <FolderArchive className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Full Local JSON Backup &amp; Restore
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Save or restore all folders, tasks, habits, procrastination logs, calendar events, countdowns, and timer sessions offline.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onDownloadJsonBackup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-200 dark:hover:bg-white/[0.06]"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON Backup
            </button>
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-500/20 dark:text-blue-300"
            >
              <Upload className="h-3.5 w-3.5" />
              Restore from JSON
            </button>
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onRestoreJsonBackup(file);
                }
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </section>

      {/* Independent Excel Category Manager */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#171a21]">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-500">
            <Tag className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Excel Categories (Independent of App Folders)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Folders organize your projects inside Candence. Categories classify your tasks, habits, and procrastination logs in Excel independently.
            </p>

            <form onSubmit={handleAddCatSubmit} className="mt-3 flex gap-2">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Add category (e.g. Side Hustle, Thesis)"
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-violet-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-300"
                >
                  {cat}
                  {categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveCategory(cat)}
                      className="text-slate-400 hover:text-rose-500"
                      aria-label={`Remove ${cat}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
