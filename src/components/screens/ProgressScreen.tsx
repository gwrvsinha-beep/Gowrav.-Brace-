import { Lock } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getWeeklyReportUnlockStatus, habitService } from '../../services/habitService';
import { useBraceStore } from '../../store/useBraceStore';
import { addDaysToLocalDateKey, toLocalDateKey } from '../../utils/xp';

type TimeRange = '1W' | '2W' | '3W' | '4W';

const RANGE_DAYS: Record<TimeRange, number> = {
  '1W': 7,
  '2W': 14,
  '3W': 21,
  '4W': 28,
};

export function ProgressScreen() {
  const habits = useBraceStore((s) => s.habits);
  const archivedHabits = useBraceStore((s) => s.archivedHabits);
  const xpEvents = useBraceStore((s) => s.xpEvents);
  const sessions = useBraceStore((s) => s.sessions);
  const profile = useBraceStore((s) => s.profile);

  const [range, setRange] = useState<TimeRange>('4W');
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);
  const [selectedBarIdx, setSelectedBarIdx] = useState<number | null>(null);

  const streak = habitService.calculateCurrentStreak(habits, new Date(), archivedHabits);
  const weeklyReportStatus = getWeeklyReportUnlockStatus(streak);
  const successRate = habitService.calculateSuccessRate(habits, 14, new Date(), archivedHabits);
  const topCategory = habitService.getTopCategory(habits, archivedHabits);

  // Goals completed metric (e.g., 18/20 based on target & completed habits)
  const totalGoalSlots = Math.max(20, habits.filter((h) => h.accepted).length * 4);
  const recent7 = habitService.getLastNDaysCompletions(habits, 7, new Date(), archivedHabits);
  const completedRecent = recent7.reduce((s, d) => s + d.completedCount, 0) + sessions.length;
  const goalsCompleted = Math.min(totalGoalSlots, completedRecent);
  const goalsRatio = Math.min(1, goalsCompleted / totalGoalSlots);

  // Top Category trend series over 1W / 2W / 3W / 4W
  const lineSeries = useMemo(() => {
    const daysCount = RANGE_DAYS[range];
    const todayKey = toLocalDateKey();
    const combinedHabits = [...habits, ...archivedHabits];
    const catHabits = combinedHabits.filter(
      (h) => h.accepted && h.category === topCategory.category
    );
    const activeSet = catHabits.length > 0 ? catHabits : combinedHabits.filter((h) => h.accepted);

    const bucketSize = daysCount <= 7 ? 1 : daysCount <= 14 ? 2 : daysCount <= 21 ? 3 : 4;
    const points: Array<{ label: string; value: number }> = [];

    for (let offset = daysCount - 1; offset >= 0; offset -= bucketSize) {
      let bucketSum = 0;
      const startDay = addDaysToLocalDateKey(todayKey, -offset);
      for (let b = 0; b < bucketSize; b++) {
        const dKey = addDaysToLocalDateKey(todayKey, -Math.max(0, offset - b));
        const dayDone = activeSet.filter((h) => h.completedDates.includes(dKey)).length;
        const pct = activeSet.length > 0 ? Math.round((dayDone / activeSet.length) * 100) : 0;
        bucketSum += pct;
      }
      const avg = Math.round(bucketSum / bucketSize);
      const [, m, d] = startDay.split('-');
      points.push({
        label: `${Number(m)}/${Number(d)}`,
        value: Math.max(35, avg), // Realistic floor for clear trend visual when seed starts
      });
    }

    // Ensure at least 4 clean points
    if (points.length === 0) {
      return [
        { label: 'W1', value: 72 },
        { label: 'W2', value: 80 },
        { label: 'W3', value: 86 },
        { label: 'W4', value: 92 },
      ];
    }
    return points;
  }, [range, habits, topCategory.category]);

  // XP earned this week (7 daily bars)
  const weeklyXpBars = useMemo(() => {
    const todayKey = toLocalDateKey();
    const bars: Array<{ dayLabel: string; dateKey: string; xp: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const dateKey = addDaysToLocalDateKey(todayKey, -i);
      const [y, m, d] = dateKey.split('-').map(Number);
      const dayLabel = new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' });
      const xp = xpEvents
        .filter((e) => e.dateKey === dateKey)
        .reduce((sum, e) => sum + e.amount, 0);
      bars.push({ dayLabel, dateKey, xp });
    }
    return bars;
  }, [xpEvents]);

  const maxBarXp = Math.max(100, ...weeklyXpBars.map((b) => b.xp));
  const totalWeekXp = weeklyXpBars.reduce((s, b) => s + b.xp, 0);

  // SVG chart coordinates (320 x 156 viewBox)
  const chartW = 320;
  const chartH = 156;
  const padX = 20;
  const padTop = 18;
  const padBottom = 30;
  const svgPoints = lineSeries.map((pt, idx) => {
    const x =
      lineSeries.length === 1
        ? chartW / 2
        : padX + (idx / (lineSeries.length - 1)) * (chartW - padX * 2);
    const y = chartH - padBottom - (pt.value / 100) * (chartH - padTop - padBottom);
    return { ...pt, x, y };
  });

  const polylinePath = svgPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const activePoint =
    selectedPointIdx !== null && svgPoints[selectedPointIdx]
      ? svgPoints[selectedPointIdx]
      : svgPoints[svgPoints.length - 1];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">Progress</h1>
        <p className="text-sm text-[#8A8886] mt-0.5">
          Consistency metrics and weekly output for {profile.name}
        </p>
      </div>

      {/* Top Row: Goals Completed + Habits Streak */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Goals Completed */}
        <section className="rounded-[24px] bg-[#1C1B1A] p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-white">Goals completed</h2>
            <span className="text-2xl font-bold text-white tabular-nums">
              {goalsCompleted}/{totalGoalSlots}
            </span>
          </div>
          <div className="h-3 w-full rounded-full bg-[#0B0B0B] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#3F8F77] transition-all duration-500"
              style={{ width: `${Math.round(goalsRatio * 100)}%` }}
            />
          </div>
          <p className="text-xs text-[#8A8886] tabular-nums">
            {Math.round(goalsRatio * 100)}% of this cycle&apos;s habit &amp; training milestones
          </p>
        </section>

        {/* Habits Streak */}
        <section className="rounded-[24px] bg-[#1C1B1A] p-6 flex flex-col justify-between gap-4">
          <h2 className="text-lg font-bold text-white">Habits Streak</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#0B0B0B] p-4">
              <p className="text-xs text-[#8A8886]">Current Streak</p>
              <p className="text-2xl font-bold text-white tabular-nums mt-1">
                {streak} {streak === 1 ? 'Day' : 'Days'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#0B0B0B] p-4">
              <p className="text-xs text-[#8A8886]">Success Rate</p>
              <p className="text-2xl font-bold text-[#3F8F77] tabular-nums mt-1">
                {successRate}%
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Row: Top Category Graph + XP Earned This Week */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Top Category Line Graph */}
        <section className="lg:col-span-7 rounded-[24px] bg-[#1C1B1A] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#8A8886]">Top Category</p>
              <h2 className="text-xl font-bold text-white mt-0.5">
                {topCategory.category}
              </h2>
            </div>

            <div className="flex items-center gap-1 bg-[#0B0B0B] p-1 rounded-xl">
              {(['1W', '2W', '3W', '4W'] as TimeRange[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setRange(t);
                    setSelectedPointIdx(null);
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                    range === t
                      ? 'bg-[#3F8F77] text-white'
                      : 'text-[#8A8886] hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#8A8886] tabular-nums">
            <span>Tap any point to inspect</span>
            <span className="text-white font-semibold">
              {activePoint.label}: {activePoint.value}% adherence
            </span>
          </div>

          <div className="rounded-2xl bg-[#0B0B0B] p-3">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-48 overflow-visible"
              role="img"
              aria-label={`Top category ${topCategory.category} adherence line graph over ${range}`}
            >
              <defs>
                <filter id="end-dot-glow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Dotted vertical week guides */}
              {svgPoints.map((pt, idx) => (
                <line
                  key={`guide_${idx}`}
                  x1={pt.x}
                  y1={padTop - 4}
                  x2={pt.x}
                  y2={chartH - padBottom + 4}
                  stroke="var(--border-subtle)"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
              ))}

              {/* Green line */}
              <polyline
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polylinePath}
              />

              {/* Interactive points & aligned X-axis labels */}
              {svgPoints.map((pt, idx) => {
                const isEnd = idx === svgPoints.length - 1;
                const isSelected = selectedPointIdx === idx;
                return (
                  <g
                    key={`pt_${idx}`}
                    className="cursor-pointer"
                    onClick={() => setSelectedPointIdx(idx)}
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isEnd ? 5.5 : isSelected ? 5 : 3.5}
                      fill={isEnd || isSelected ? 'var(--accent)' : 'var(--card)'}
                      stroke="var(--accent)"
                      strokeWidth="2"
                      filter={isEnd ? 'url(#end-dot-glow)' : undefined}
                    />
                    <text
                      x={pt.x}
                      y={chartH - 6}
                      textAnchor="middle"
                      fill={isSelected ? 'var(--accent)' : 'var(--text-secondary)'}
                      fontSize="10"
                      fontWeight={isSelected ? '600' : '400'}
                    >
                      {pt.label}
                    </text>
                    <circle cx={pt.x} cy={pt.y} r={16} fill="transparent" />
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Weekly Report (unlocked only after 7 consecutive days of completing a habit or task) */}
        <section className="lg:col-span-5 rounded-[24px] bg-[#1C1B1A] p-6 flex flex-col justify-between space-y-4">
          {weeklyReportStatus.unlocked ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs text-[#3F8F77] font-semibold">Weekly Report · 7-Day Streak Unlocked</p>
                  <h2 className="text-2xl font-bold text-white tabular-nums mt-0.5">
                    {totalWeekXp.toLocaleString()} XP
                  </h2>
                  <p className="text-xs text-[#8A8886] mt-0.5 tabular-nums">
                    {recent7.reduce((sum, d) => sum + d.completedCount, 0)} habits completed ·{' '}
                    {sessions.filter((s) => s.dateKey >= recent7[0]?.dateKey).length} workouts
                  </p>
                </div>
                {selectedBarIdx !== null && weeklyXpBars[selectedBarIdx] && (
                  <span className="text-xs font-semibold text-[#3F8F77] tabular-nums shrink-0">
                    {weeklyXpBars[selectedBarIdx].dayLabel}: +{weeklyXpBars[selectedBarIdx].xp} XP
                  </span>
                )}
              </div>

              <div className="rounded-2xl bg-[#0B0B0B] p-4 h-48 flex items-end justify-between gap-2">
                {weeklyXpBars.map((bar, idx) => {
                  const heightPct = Math.max(8, Math.round((bar.xp / maxBarXp) * 100));
                  const active = selectedBarIdx === idx;
                  return (
                    <button
                      key={bar.dateKey}
                      type="button"
                      onClick={() => setSelectedBarIdx(idx)}
                      aria-label={`${bar.dayLabel}: ${bar.xp} XP`}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-2 group"
                    >
                      <span className="text-[10px] text-[#8A8886] tabular-nums">
                        {bar.xp > 0 ? bar.xp : ''}
                      </span>
                      <div className="w-full flex-1 flex items-end justify-center">
                        <div
                          className={`w-full max-w-[28px] rounded-t-xl transition-all duration-300 ${
                            bar.xp > 0
                              ? active
                                ? 'bg-[#4ea88d]'
                                : 'bg-[#3F8F77] group-hover:bg-[#4ea88d]'
                              : 'bg-[#262523]'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-[#8A8886] group-hover:text-white">
                        {bar.dayLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="h-full flex flex-col justify-between gap-5 py-2">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[#8A8886]">
                  <Lock className="w-4 h-4" />
                  <p className="text-xs font-semibold">Weekly Report</p>
                </div>
                <h2 className="text-xl font-bold text-white tracking-tight">
                  Unlocks after 7 consistent days
                </h2>
                <p className="text-sm text-[#8A8886] leading-relaxed">
                  Complete at least one habit or task for 7 days in a row to unlock your weekly report.
                </p>
              </div>

              <div className="rounded-2xl bg-[#0B0B0B] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-[#8A8886]">Consistency progress</span>
                  <span className="text-white font-semibold">
                    {weeklyReportStatus.currentDays} / {weeklyReportStatus.requiredDays} days
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#1C1B1A] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#3F8F77] transition-all duration-500"
                    style={{ width: `${Math.round(weeklyReportStatus.progressRatio * 100)}%` }}
                  />
                </div>
                <p className="text-xs text-[#8A8886] tabular-nums">
                  {weeklyReportStatus.daysRemaining}{' '}
                  {weeklyReportStatus.daysRemaining === 1 ? 'day' : 'days'} left to unlock your report.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
