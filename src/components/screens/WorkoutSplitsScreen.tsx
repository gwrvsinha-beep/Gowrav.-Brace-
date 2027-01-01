import {
  ChevronRight,
  Clock,
  Dumbbell,
  Play,
  Search,
  Target,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ALL_LIBRARY_EXERCISES,
  ALL_WORKOUT_SPLITS,
  LIBRARY_MUSCLE_FILTERS,
  filterLibraryExercises,
  getSplitById,
  getTodayWorkoutForSplit,
  groupSplitsByDays,
} from '../../services/workoutSplitsService';
import { useBraceStore } from '../../store/useBraceStore';
import type { WorkoutSplit } from '../../types/workoutSplits';

type WorkoutsViewMode = 'splits' | 'library';
type DayFilterValue = 'all' | 3 | 4 | 5 | 6;

const DAY_FILTER_CHIPS: Array<{ label: string; value: DayFilterValue }> = [
  { label: 'All', value: 'all' },
  { label: '3 days', value: 3 },
  { label: '4 days', value: 4 },
  { label: '5 days', value: 5 },
  { label: '6 days', value: 6 },
];

export function WorkoutSplitsScreen() {
  const activeSplitId = useBraceStore((s) => s.activeSplitId);
  const activeWorkoutSession = useBraceStore((s) => s.activeWorkoutSession);
  const openSubView = useBraceStore((s) => s.openSubView);
  const setActiveSplit = useBraceStore((s) => s.setActiveSplit);
  const startWorkoutSession = useBraceStore((s) => s.startWorkoutSession);

  const [mode, setMode] = useState<WorkoutsViewMode>('splits');
  const [dayFilter, setDayFilter] = useState<DayFilterValue>('all');
  const [libraryQuery, setLibraryQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState('All');

  const activeSplit: WorkoutSplit = useMemo(() => {
    return (
      getSplitById(activeSplitId) ??
      getSplitById('split_ppl') ??
      ALL_WORKOUT_SPLITS[0]
    );
  }, [activeSplitId]);

  const todayWorkout = useMemo(
    () => getTodayWorkoutForSplit(activeSplit),
    [activeSplit]
  );

  const hasActiveSessionForToday =
    activeWorkoutSession?.splitId === activeSplit.id &&
    activeWorkoutSession?.dayId === todayWorkout.id;

  const filteredSplits = useMemo(() => {
    if (dayFilter === 'all') return ALL_WORKOUT_SPLITS;
    return ALL_WORKOUT_SPLITS.filter(
      (split) =>
        split.daysPerWeek === dayFilter ||
        Boolean(split.scheduleOptions?.some((opt) => opt.daysPerWeek === dayFilter))
    );
  }, [dayFilter]);

  const groupedSplits = useMemo(() => {
    if (dayFilter !== 'all') {
      return [
        {
          daysPerWeek: dayFilter,
          label: `${dayFilter} days / week`,
          splits: filteredSplits,
        },
      ];
    }
    return groupSplitsByDays(filteredSplits);
  }, [dayFilter, filteredSplits]);

  const filteredLibrary = useMemo(
    () => filterLibraryExercises(ALL_LIBRARY_EXERCISES, libraryQuery, muscleFilter),
    [libraryQuery, muscleFilter]
  );

  const handleOpenSplit = (splitId: string) => {
    openSubView('split_detail', splitId);
  };

  const handleStartToday = (split: WorkoutSplit) => {
    const day = getTodayWorkoutForSplit(split);
    startWorkoutSession({ split, day });
  };

  return (
    <div className="space-y-6 pb-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            className="text-3xl md:text-4xl font-extrabold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Workouts
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Pick a split. Tap to see the workouts.
          </p>
        </div>

        {/* Toggle: Splits / Library */}
        <div
          role="tablist"
          aria-label="Workouts view toggle"
          className="inline-flex p-1 rounded-2xl border self-start sm:self-auto"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {(
            [
              { id: 'splits', label: 'Splits' },
              { id: 'library', label: 'Library' },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className="min-h-[38px] px-5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Resume In-Progress Banner (only if an active session is different from today's card) */}
      {activeWorkoutSession && !hasActiveSessionForToday && (
        <button
          type="button"
          onClick={() => openSubView('workout_session', activeWorkoutSession.splitId)}
          className="w-full rounded-[20px] p-4 border flex items-center justify-between gap-3 text-left transition-colors"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
          }}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
              Session In Progress
            </p>
            <p className="text-sm font-bold truncate mt-0.5" style={{ color: 'var(--text-primary)' }}>
              {activeWorkoutSession.dayTitle} · {activeWorkoutSession.splitName}
            </p>
          </div>
          <span
            className="min-h-[36px] px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Resume
          </span>
        </button>
      )}

      {mode === 'splits' ? (
        <>
          {/* Your Split Hero Card */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
                Your split
              </h2>
              <span
                className="text-[11px] font-semibold"
                style={{ color: 'var(--accent)' }}
              >
                {activeSplit.muscleFrequency}
              </span>
            </div>

            <article
              className="rounded-[24px] overflow-hidden border grid grid-cols-1 md:grid-cols-12"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'color-mix(in srgb, var(--accent) 40%, transparent)',
              }}
            >
              <button
                type="button"
                onClick={() => handleOpenSplit(activeSplit.id)}
                className="relative aspect-[16/9] md:aspect-auto md:h-[210px] md:col-span-5 w-full block overflow-hidden bg-[#0B0B0B] text-left group"
                aria-label={`Open your active split ${activeSplit.name}`}
              >
                <img
                  src={activeSplit.image}
                  alt={activeSplit.name}
                  loading="eager"
                  decoding="sync"
                  className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent md:bg-gradient-to-r md:from-transparent md:via-transparent md:to-black/25" />

                <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
                  <span
                    className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider"
                    style={{ backgroundColor: '#39E58C', color: '#07130C' }}
                  >
                    Active
                  </span>
                </div>

                <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3 md:hidden">
                  <div className="min-w-0">
                    <h3 className="text-xl font-extrabold tracking-tight text-white keep-white leading-tight truncate">
                      {activeSplit.name}
                    </h3>
                    <p className="text-xs text-white/85 keep-white mt-0.5 truncate">
                      Today&apos;s workout:{' '}
                      <strong className="text-[#39E58C]">{todayWorkout.title}</strong>
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-white/80 keep-white shrink-0 mb-1" />
                </div>
              </button>

              <div className="md:col-span-7 p-4 md:p-6 flex flex-col justify-between gap-4">
                <button
                  type="button"
                  onClick={() => handleOpenSplit(activeSplit.id)}
                  className="hidden md:flex items-start justify-between gap-4 text-left"
                >
                  <div className="min-w-0">
                    <h3
                      className="text-2xl font-extrabold tracking-tight leading-tight truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {activeSplit.name}
                    </h3>
                    <p className="text-sm mt-1 truncate" style={{ color: 'var(--text-secondary)' }}>
                      Today&apos;s workout:{' '}
                      <strong style={{ color: 'var(--accent)' }}>{todayWorkout.title}</strong>
                    </p>
                    <p className="text-xs mt-1.5 line-clamp-1" style={{ color: 'var(--text-secondary)' }}>
                      {activeSplit.subtitle}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 shrink-0 mt-1" style={{ color: 'var(--text-secondary)' }} />
                </button>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="px-2.5 py-1 rounded-xl text-[11px] font-bold tabular-nums"
                      style={{
                        backgroundColor: 'var(--surface-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {activeSplit.daysPerWeek} days/wk
                    </span>
                    <span
                      className="px-2.5 py-1 rounded-xl text-[11px] font-bold"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent)',
                      }}
                    >
                      {activeSplit.goal}
                    </span>
                    <span
                      className="px-2.5 py-1 rounded-xl text-[11px] font-semibold"
                      style={{
                        backgroundColor: 'var(--surface-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      ~{todayWorkout.estimatedMinutes} min
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStartToday(activeSplit)}
                    className="min-h-[40px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{hasActiveSessionForToday ? 'Resume workout' : "Start today's workout"}</span>
                  </button>
                </div>
              </div>
            </article>
          </section>

          {/* Filters: All, 3, 4, 5, 6 days */}
          <section className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {DAY_FILTER_CHIPS.map((chip) => {
              const active = dayFilter === chip.value;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setDayFilter(chip.value)}
                  aria-pressed={active}
                  className="min-h-[40px] px-4 rounded-2xl border text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-text)' : 'var(--text-primary)',
                  }}
                >
                  {chip.label}
                </button>
              );
            })}
          </section>

          {/* Split Cards Grouped by Days per Week */}
          <div className="space-y-8">
            {groupedSplits.map((group) => (
              <section key={group.daysPerWeek} className="space-y-3.5">
                <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <h2
                    className="text-lg font-extrabold tracking-tight"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {group.label}
                  </h2>
                  <span
                    className="text-xs font-semibold tabular-nums"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {group.splits.length} {group.splits.length === 1 ? 'split' : 'splits'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {group.splits.map((split) => {
                    const isActive = split.id === activeSplit.id;
                    const daysTag =
                      split.scheduleOptions && split.scheduleOptions.length > 1
                        ? `${split.scheduleOptions.map((o) => o.daysPerWeek).join(' / ')} days`
                        : `${split.daysPerWeek} days`;

                    return (
                      <article
                        key={`${group.daysPerWeek}-${split.id}`}
                        className="group rounded-[22px] overflow-hidden border flex flex-col transition-transform duration-150 hover:-translate-y-0.5"
                        style={{
                          backgroundColor: 'var(--card)',
                          borderColor: isActive
                            ? 'color-mix(in srgb, var(--accent) 55%, transparent)'
                            : 'var(--border-subtle)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenSplit(split.id)}
                          className="relative aspect-[16/9] w-full overflow-hidden bg-[#0B0B0B] text-left block"
                          aria-label={`Open ${split.name}`}
                        >
                          <img
                            src={split.image}
                            alt={split.name}
                            loading="eager"
                            decoding="sync"
                            className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

                          <div className="absolute top-3 left-3 flex items-center gap-1.5">
                            <span
                              className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm tabular-nums"
                              style={{
                                backgroundColor: 'rgba(11, 11, 11, 0.78)',
                                color: '#FFFFFF',
                              }}
                            >
                              {daysTag}
                            </span>
                            {isActive && (
                              <span
                                className="px-2 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider"
                                style={{ backgroundColor: '#39E58C', color: '#07130C' }}
                              >
                                Active
                              </span>
                            )}
                          </div>

                          <div className="absolute bottom-3 left-3.5 right-3.5">
                            <h3 className="text-lg font-extrabold tracking-tight text-white keep-white leading-tight">
                              {split.name}
                            </h3>
                          </div>
                        </button>

                        <div className="flex-1 p-4 flex flex-col justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                              <span style={{ color: 'var(--accent)' }}>{split.goal}</span>
                              <span style={{ color: 'var(--text-secondary)' }}>·</span>
                              <span style={{ color: 'var(--text-primary)' }}>{split.level}</span>
                            </div>
                            <p
                              className="text-xs leading-relaxed line-clamp-2"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {split.subtitle}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleOpenSplit(split.id)}
                              className="text-xs font-bold inline-flex items-center gap-1"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              <span>See workouts</span>
                              <ChevronRight className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                            </button>

                            {!isActive && (
                              <button
                                type="button"
                                onClick={() => setActiveSplit(split.id)}
                                className="min-h-[32px] px-3 rounded-xl border text-[11px] font-bold transition-colors"
                                style={{
                                  backgroundColor: 'var(--surface-subtle)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                Set active
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </>
      ) : (
        /* Exercise Library View */
        <section className="space-y-4">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-secondary)' }}
            />
            <input
              type="search"
              value={libraryQuery}
              onChange={(e) => setLibraryQuery(e.target.value)}
              placeholder="Search exercises, muscles, or equipment..."
              aria-label="Search exercise library"
              className="w-full min-h-[46px] pl-10 pr-10 rounded-2xl border text-sm focus:outline-none"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            {libraryQuery && (
              <button
                type="button"
                onClick={() => setLibraryQuery('')}
                aria-label="Clear library search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {LIBRARY_MUSCLE_FILTERS.map((muscle) => {
              const active = muscleFilter === muscle;
              return (
                <button
                  key={muscle}
                  type="button"
                  onClick={() => setMuscleFilter(muscle)}
                  className="min-h-[36px] px-3.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-text)' : 'var(--text-primary)',
                  }}
                >
                  {muscle}
                </button>
              );
            })}
          </div>

          <p className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {filteredLibrary.length}{' '}
            {filteredLibrary.length === 1 ? 'exercise' : 'exercises'}
          </p>

          {filteredLibrary.length === 0 ? (
            <div
              className="rounded-[24px] p-10 text-center border space-y-2"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border-subtle)' }}
            >
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                No matching exercises
              </p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Try another muscle filter or search term.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredLibrary.map((ex) => (
                <article
                  key={`${ex.sourceSplitId}-${ex.id}`}
                  className="rounded-[20px] p-4 border space-y-2.5"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                        <span style={{ color: 'var(--accent)' }}>{ex.primaryMuscle}</span>
                        <span style={{ color: 'var(--text-secondary)' }}>·</span>
                        <span style={{ color: 'var(--text-secondary)' }}>{ex.equipment}</span>
                      </div>
                      <h3
                        className="text-base font-bold leading-snug mt-0.5"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {ex.name}
                      </h3>
                    </div>
                    <Dumbbell className="w-4 h-4 shrink-0 mt-1" style={{ color: 'var(--text-secondary)' }} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
                    <span style={{ color: 'var(--text-primary)' }}>
                      <strong>{ex.sets}</strong> sets × <strong>{ex.reps}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                      <Clock className="w-3.5 h-3.5" /> {ex.rest}
                    </span>
                  </div>

                  <div
                    className="rounded-xl p-2.5 flex items-start gap-2"
                    style={{ backgroundColor: 'var(--surface-subtle)' }}
                  >
                    <Target className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                    <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {ex.formTips}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenSplit(ex.sourceSplitId)}
                    className="text-[11px] font-bold inline-flex items-center gap-1"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span>From {ex.sourceSplitName}</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
