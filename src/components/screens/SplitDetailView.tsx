import {
  AlertTriangle,
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Heart,
  Play,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getSplitById } from '../../services/workoutSplitsService';
import { useBraceStore } from '../../store/useBraceStore';
import type { SplitDay } from '../../types/workoutSplits';

export function SplitDetailView({ itemId }: { itemId: string }) {
  const item = useMemo(() => getSplitById(itemId), [itemId]);
  const closeSubView = useBraceStore((s) => s.closeSubView);
  const favoriteSplitIds = useBraceStore((s) => s.favoriteSplitIds);
  const toggleFavoriteSplit = useBraceStore((s) => s.toggleFavoriteSplit);
  const logSplitDayComplete = useBraceStore((s) => s.logSplitDayComplete);
  const activeSplitId = useBraceStore((s) => s.activeSplitId);
  const setActiveSplit = useBraceStore((s) => s.setActiveSplit);
  const startWorkoutSession = useBraceStore((s) => s.startWorkoutSession);
  const experience = useBraceStore((s) => s.profile.experience);

  const defaultDays = useMemo(() => {
    if (!item || !item.scheduleOptions?.length) return null;
    if (experience === 'beginner') {
      const threeDay = item.scheduleOptions.find((o) => o.daysPerWeek === 3);
      if (threeDay) return threeDay.daysPerWeek;
    }
    return item.daysPerWeek;
  }, [item, experience]);

  const [selectedFrequency, setSelectedFrequency] = useState<number | null>(defaultDays);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [completionNote, setCompletionNote] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [itemId]);

  if (!item) {
    return (
      <div
        className="rounded-[24px] p-8 text-center border space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border-subtle)' }}
      >
        <p className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
          Program not found
        </p>
        <button
          type="button"
          onClick={closeSubView}
          className="min-h-[42px] px-5 rounded-2xl text-xs font-bold"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
        >
          Back to Splits
        </button>
      </div>
    );
  }

  const isFav = favoriteSplitIds.includes(item.id);
  const scheduleOptions = item.scheduleOptions ?? [];
  const activeScheduleOption =
    scheduleOptions.length > 0
      ? scheduleOptions.find((o) => o.daysPerWeek === selectedFrequency) ?? scheduleOptions[0]
      : null;
  const displayedDaysPerWeek = activeScheduleOption
    ? activeScheduleOption.daysPerWeek
    : item.daysPerWeek;
  const activeDays: SplitDay[] = activeScheduleOption ? activeScheduleOption.days : item.days;
  const safeDayIdx = selectedDayIdx < activeDays.length ? selectedDayIdx : 0;
  const activeDay = activeDays[safeDayIdx];
  const schedule = activeScheduleOption ? activeScheduleOption.weeklySchedule : item.weeklySchedule;

  const isExerciseExpanded = (exId: string, index: number) => {
    if (expandedIds[exId] !== undefined) return expandedIds[exId];
    return index === 0;
  };

  const toggleExercise = (exId: string, currentlyOpen: boolean) => {
    setExpandedIds((prev) => ({ ...prev, [exId]: !currentlyOpen }));
  };

  const expandAll = () => {
    const next: Record<string, boolean> = {};
    activeDay.exercises.forEach((ex) => {
      next[ex.id] = true;
    });
    setExpandedIds(next);
  };

  const collapseAll = () => {
    const next: Record<string, boolean> = {};
    activeDay.exercises.forEach((ex) => {
      next[ex.id] = false;
    });
    setExpandedIds(next);
  };

  const handleMarkComplete = () => {
    const receipt = logSplitDayComplete({
      splitId: item.id,
      splitName: item.name,
      dayTitle: activeDay.title,
      estimatedMinutes: activeDay.estimatedMinutes,
      category: item.goal === 'Fat Loss & Conditioning' ? 'HIIT' : 'Strength',
    });
    if (receipt.totalXpAwarded > 0) {
      setCompletionNote(
        `Logged ${activeDay.title} · +${receipt.totalXpAwarded} XP earned${
          receipt.leveledUpTo ? ` · Level Up to ${receipt.leveledUpTo.name}!` : ''
        }`
      );
    } else {
      setCompletionNote(
        receipt.antiCheatNote ?? `Logged ${activeDay.title}. Great consistency!`
      );
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={closeSubView}
          className="min-h-[42px] px-3.5 rounded-2xl border flex items-center gap-2 text-xs font-bold transition-colors"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSplit(item.id)}
            className="min-h-[42px] px-3.5 rounded-2xl border flex items-center gap-1.5 text-xs font-bold transition-colors"
            style={{
              backgroundColor: activeSplitId === item.id ? 'var(--accent)' : 'var(--card)',
              borderColor: activeSplitId === item.id ? 'var(--accent)' : 'var(--border-subtle)',
              color: activeSplitId === item.id ? 'var(--accent-text)' : 'var(--text-primary)',
            }}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{activeSplitId === item.id ? 'Active' : 'Set Active'}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleFavoriteSplit(item.id)}
            aria-label={isFav ? 'Remove from favourites' : 'Save to favourites'}
            aria-pressed={isFav}
            className="min-h-[42px] px-3.5 rounded-2xl border flex items-center gap-2 text-xs font-bold"
            style={{
              backgroundColor: isFav ? 'var(--accent-soft)' : 'var(--card)',
              borderColor: isFav ? 'var(--accent)' : 'var(--border-subtle)',
              color: isFav ? 'var(--accent)' : 'var(--text-primary)',
            }}
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
            <span className="hidden sm:inline">{isFav ? 'Saved' : 'Favourite'}</span>
          </button>
        </div>
      </div>

      {/* Hero Card (side-by-side uncropped 16:9 on desktop) */}
      <section
        className="rounded-[24px] overflow-hidden border grid grid-cols-1 lg:grid-cols-12"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="relative aspect-[16/9] lg:aspect-auto lg:col-span-7 bg-[#0B0B0B] overflow-hidden">
          <img
            src={item.image}
            alt={`${item.name} illustration`}
            loading="eager"
            decoding="sync"
            className="w-full h-full object-cover object-[50%_20%]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent lg:hidden" />
          <div className="absolute bottom-4 left-5 right-5 lg:hidden">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold mb-1">
              <span className="text-[#39E58C] keep-white uppercase tracking-wider">
                Workout Split
              </span>
              <span className="text-white/60 keep-white">·</span>
              <span className="text-white keep-white">{displayedDaysPerWeek} days/wk</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white keep-white">
              {item.name}
            </h1>
          </div>
        </div>

        <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="hidden lg:flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                Workout Split
              </span>
              <span style={{ color: 'var(--text-secondary)' }}>·</span>
              <span style={{ color: 'var(--text-primary)' }}>{displayedDaysPerWeek} days/week</span>
              <span style={{ color: 'var(--text-secondary)' }}>·</span>
              <span style={{ color: 'var(--text-secondary)' }}>{item.level}</span>
            </div>
            <h1
              className="hidden lg:block text-3xl font-extrabold tracking-tight leading-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {item.name}
            </h1>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {item.subtitle}
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Goal</p>
                <p className="text-xs font-bold mt-0.5 leading-snug" style={{ color: 'var(--text-primary)' }}>
                  {item.goal}
                </p>
              </div>
              <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Level</p>
                <p className="text-xs font-bold mt-0.5" style={{ color: 'var(--accent)' }}>
                  {item.level}
                </p>
              </div>
              <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Days / Week</p>
                <p className="text-xs font-bold mt-0.5 tabular-nums" style={{ color: 'var(--text-primary)' }}>
                  {displayedDaysPerWeek} training days
                </p>
              </div>
              <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Equipment</p>
                <p className="text-xs font-bold mt-0.5 leading-snug" style={{ color: 'var(--text-primary)' }}>
                  {item.equipment.join(', ')}
                </p>
              </div>
            </div>
          </div>

          <div
            className="rounded-2xl p-3.5 flex items-start gap-2.5 border"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'color-mix(in srgb, var(--accent) 30%, transparent)',
            }}
          >
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {item.trainingRuleNote}
            </p>
          </div>
        </div>
      </section>

      {/* Weekly Frequency Option Switcher (e.g. PPL 3-day vs 6-day) */}
      {scheduleOptions.length > 1 && activeScheduleOption && (
        <section
          className="rounded-[24px] p-5 sm:p-6 border space-y-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                Weekly Schedule Option
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Recommended for beginners: 3 days/week
              </p>
            </div>

            <div
              className="inline-flex p-1 rounded-2xl border"
              style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border-subtle)' }}
            >
              {scheduleOptions.map((opt) => {
                const active = activeScheduleOption.daysPerWeek === opt.daysPerWeek;
                return (
                  <button
                    key={opt.daysPerWeek}
                    type="button"
                    onClick={() => {
                      setSelectedFrequency(opt.daysPerWeek);
                      setSelectedDayIdx(0);
                      setCompletionNote(null);
                    }}
                    className="min-h-[38px] px-4 rounded-xl text-xs font-bold transition-colors whitespace-nowrap"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'transparent',
                      color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
            {activeScheduleOption.recommendedFor && (
              <span className="font-bold mr-1.5" style={{ color: 'var(--accent)' }}>
                {activeScheduleOption.recommendedFor} ·
              </span>
            )}
            {activeScheduleOption.note}
          </p>
        </section>
      )}


      {/* Weekly Schedule */}
      <section
        className="rounded-[24px] p-5 sm:p-6 border space-y-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h2 className="text-lg font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Weekly Schedule
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {schedule.map((slot) => (
            <div
              key={slot.day}
              className="rounded-2xl p-3 border"
              style={{
                backgroundColor: slot.isRest ? 'var(--surface-subtle)' : 'var(--accent-soft)',
                borderColor: slot.isRest
                  ? 'transparent'
                  : 'color-mix(in srgb, var(--accent) 40%, transparent)',
              }}
            >
              <p
                className="text-[11px] font-bold uppercase tracking-wide"
                style={{ color: slot.isRest ? 'var(--text-secondary)' : 'var(--accent)' }}
              >
                {slot.day}
              </p>
              <p
                className="text-xs font-semibold mt-1 leading-snug"
                style={{ color: slot.isRest ? 'var(--text-secondary)' : 'var(--text-primary)' }}
              >
                {slot.session}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Day Selector (for multi-day splits) */}
      {activeDays.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {activeDays.map((d, idx) => {
            const active = idx === safeDayIdx;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setSelectedDayIdx(idx);
                  setCompletionNote(null);
                }}
                className="min-h-[42px] px-4 rounded-2xl border text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  color: active ? 'var(--accent-text)' : 'var(--text-primary)',
                }}
              >
                {d.dayLabel}: {d.title}
              </button>
            );
          })}
        </div>
      )}

      {/* Active Workout Day */}
      {activeDay && (
        <section className="space-y-4">
          <div
            className="rounded-[24px] p-5 sm:p-6 border space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                  {activeDay.dayLabel}
                </p>
                <h2
                  className="text-2xl font-extrabold tracking-tight mt-0.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {activeDay.title}
                </h2>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  {activeDay.focus} · ~{activeDay.estimatedMinutes} min · {activeDay.exercises.length} exercises
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => startWorkoutSession({ split: item, day: activeDay })}
                  className="min-h-[40px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Start workout</span>
                </button>
                <button
                  type="button"
                  onClick={expandAll}
                  className="min-h-[36px] px-3 rounded-xl border text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Expand All
                </button>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="min-h-[36px] px-3 rounded-xl border text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Collapse
                </button>
              </div>
            </div>

            {/* Warm-Up */}
            <div
              className="rounded-2xl p-4 flex items-start gap-3"
              style={{ backgroundColor: 'var(--surface-subtle)' }}
            >
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Flame className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--text-primary)' }}>
                  Warm-Up
                </p>
                <p className="text-xs leading-relaxed mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {activeDay.warmup}
                </p>
              </div>
            </div>
          </div>

          {/* Exercise List */}
          <div className="space-y-3">
            {activeDay.exercises.map((exercise, idx) => {
              const open = isExerciseExpanded(exercise.id, idx);
              return (
                <article
                  key={exercise.id}
                  className="rounded-[24px] border overflow-hidden transition-colors"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: open
                      ? 'color-mix(in srgb, var(--accent) 45%, transparent)'
                      : 'var(--border-subtle)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => toggleExercise(exercise.id, open)}
                    className="w-full p-5 text-left flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="w-6 h-6 rounded-lg text-xs font-extrabold flex items-center justify-center tabular-nums shrink-0"
                          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                        >
                          {idx + 1}
                        </span>
                        <h3 className="text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                          {exercise.name}
                        </h3>
                        {exercise.focus && (
                          <span
                            className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md"
                            style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--accent)' }}
                          >
                            {exercise.focus}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
                        <span style={{ color: 'var(--text-primary)' }}>
                          <strong>{exercise.sets}</strong> sets × <strong>{exercise.reps}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                          <Clock className="w-3.5 h-3.5" /> {exercise.rest}
                        </span>
                        {exercise.intensity && (
                          <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                            {exercise.intensity}
                          </span>
                        )}
                      </div>

                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        <strong style={{ color: 'var(--text-primary)' }}>Muscles:</strong>{' '}
                        {exercise.musclesWorked} ·{' '}
                        <strong style={{ color: 'var(--text-primary)' }}>Equipment:</strong>{' '}
                        {exercise.equipment}
                      </p>
                    </div>

                    <span className="shrink-0 mt-1" style={{ color: 'var(--text-secondary)' }}>
                      {open ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                    </span>
                  </button>

                  {open && (
                    <div
                      className="px-5 pb-5 pt-3 border-t grid grid-cols-1 md:grid-cols-2 gap-3"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                        <p className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                          <Target className="w-3.5 h-3.5" /> Form Tips
                        </p>
                        <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--text-primary)' }}>
                          {exercise.formTips}
                        </p>
                      </div>

                      <div className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                        <p className="text-[11px] font-bold flex items-center gap-1.5 text-amber-500">
                          <AlertTriangle className="w-3.5 h-3.5" /> Common Mistakes
                        </p>
                        <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--text-primary)' }}>
                          {exercise.commonMistakes}
                        </p>
                      </div>

                      <div className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                        <p className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                          <ArrowDownRight className="w-3.5 h-3.5" /> Easier Option
                        </p>
                        <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--text-primary)' }}>
                          {exercise.easierOption}
                        </p>
                      </div>

                      <div className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                        <p className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                          <ArrowUpRight className="w-3.5 h-3.5" /> Harder Option
                        </p>
                        <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--text-primary)' }}>
                          {exercise.harderOption}
                        </p>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Complete Day Action */}
          <div
            className="rounded-[24px] p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Finished {activeDay.title}?
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {completionNote ?? 'Log this session to keep your Progress chart and XP moving.'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleMarkComplete}
              className="min-h-[46px] px-6 rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 shrink-0 transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Mark Day Complete</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
