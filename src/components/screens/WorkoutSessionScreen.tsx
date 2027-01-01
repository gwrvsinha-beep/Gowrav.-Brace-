import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  Timer,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_LIBRARY_EXERCISES,
  getSwapAlternatives,
} from '../../services/workoutSplitsService';
import { useBraceStore } from '../../store/useBraceStore';
import type { ActiveSessionExercise } from '../../types';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function WorkoutSessionScreen() {
  const session = useBraceStore((s) => s.activeWorkoutSession);
  const closeSubView = useBraceStore((s) => s.closeSubView);
  const toggleSessionTimerPause = useBraceStore((s) => s.toggleSessionTimerPause);
  const updateSessionSet = useBraceStore((s) => s.updateSessionSet);
  const logSessionSet = useBraceStore((s) => s.logSessionSet);
  const swapSessionExercise = useBraceStore((s) => s.swapSessionExercise);
  const startRestTimer = useBraceStore((s) => s.startRestTimer);
  const resetRestTimer = useBraceStore((s) => s.resetRestTimer);
  const finishWorkoutSession = useBraceStore((s) => s.finishWorkoutSession);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [swapTarget, setSwapTarget] = useState<ActiveSessionExercise | null>(null);
  const [swapQuery, setSwapQuery] = useState('');
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [completionMessage, setCompletionMessage] = useState<string | null>(null);
  const scrollFocusTimer = useRef<number | null>(null);

  // Scroll to top when session opens
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [session?.sessionKey]);

  // 1s ticker for live session clock and rest countdown
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  // Track mobile virtual keyboard height so the active set row is never covered
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const handleResize = () => {
      const inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      setKeyboardInset(inset);
    };
    handleResize();
    vv.addEventListener('resize', handleResize);
    vv.addEventListener('scroll', handleResize);
    return () => {
      vv.removeEventListener('resize', handleResize);
      vv.removeEventListener('scroll', handleResize);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (scrollFocusTimer.current !== null) {
        window.clearTimeout(scrollFocusTimer.current);
      }
    };
  }, []);

  const swapOptions = useMemo(() => {
    if (!swapTarget) return [];
    const q = swapQuery.trim().toLowerCase();
    if (q) {
      return ALL_LIBRARY_EXERCISES.filter(
        (ex) =>
          ex.name.toLowerCase() !== swapTarget.name.toLowerCase() &&
          `${ex.name} ${ex.musclesWorked} ${ex.equipment}`.toLowerCase().includes(q)
      ).slice(0, 12);
    }
    return getSwapAlternatives(swapTarget, 10);
  }, [swapTarget, swapQuery]);

  if (!session) {
    return (
      <div
        className="rounded-[24px] p-8 text-center border space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border-subtle)' }}
      >
        <p className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
          {completionMessage ?? 'No active workout session'}
        </p>
        <button
          type="button"
          onClick={closeSubView}
          className="min-h-[42px] px-5 rounded-2xl text-xs font-bold"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
        >
          Back to Workouts
        </button>
      </div>
    );
  }

  const elapsedSec = session.isPaused
    ? session.pausedElapsedSec
    : session.pausedElapsedSec + Math.max(0, Math.floor((nowMs - session.startedAt) / 1000));

  const restRemainingSec = session.restEndAt
    ? Math.max(0, Math.ceil((session.restEndAt - nowMs) / 1000))
    : 0;
  const restRunning = session.restEndAt !== null && restRemainingSec > 0;
  const restFinished = session.restEndAt !== null && restRemainingSec === 0;
  const restProgress =
    session.restEndAt && session.restDurationSec > 0
      ? Math.min(1, Math.max(0, restRemainingSec / session.restDurationSec))
      : 0;

  const totalSets = session.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  const completedSets = session.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.logged).length,
    0
  );

  const handleNumericChange = (
    slotId: string,
    setNumber: number,
    field: 'weightKg' | 'reps',
    raw: string
  ) => {
    const cleaned =
      field === 'weightKg'
        ? raw.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
        : raw.replace(/[^0-9]/g, '');
    updateSessionSet(slotId, setNumber, { [field]: cleaned });
  };

  const handleInputFocus = (el: HTMLElement | null) => {
    if (!el) return;
    if (scrollFocusTimer.current !== null) {
      window.clearTimeout(scrollFocusTimer.current);
    }
    scrollFocusTimer.current = window.setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);
  };

  const handleFinish = () => {
    const receipt = finishWorkoutSession();
    if (receipt) {
      setCompletionMessage(
        `Workout finished · +${receipt.totalXpAwarded} XP earned!`
      );
    }
  };

  return (
    <div
      className="space-y-5"
      style={{ paddingBottom: `${Math.max(180, keyboardInset + 180)}px` }}
    >
      {/* Top Session Header */}
      <section
        className="rounded-[24px] overflow-hidden border"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="relative h-32 sm:h-40 bg-[#0B0B0B] overflow-hidden">
          <img
            src={session.splitImage}
            alt={session.splitName}
            loading="eager"
            decoding="sync"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/35" />

          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={closeSubView}
              className="min-h-[38px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-bold backdrop-blur-sm border border-white/15"
              style={{ backgroundColor: 'rgba(11, 11, 11, 0.72)', color: '#FFFFFF' }}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={toggleSessionTimerPause}
              aria-label={session.isPaused ? 'Resume session timer' : 'Pause session timer'}
              className="min-h-[38px] px-3 rounded-xl flex items-center gap-2 text-xs font-extrabold tabular-nums backdrop-blur-sm border border-white/15"
              style={{
                backgroundColor: 'rgba(11, 11, 11, 0.78)',
                color: '#39E58C',
              }}
            >
              {session.isPaused ? (
                <Play className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Pause className="w-3.5 h-3.5 fill-current" />
              )}
              <span>{formatClock(elapsedSec)}</span>
            </button>
          </div>

          <div className="absolute bottom-3 left-4 right-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#39E58C] keep-white">
              {session.splitName}
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white keep-white leading-tight truncate">
              {session.dayTitle}
            </h1>
          </div>
        </div>

        {/* Duration, XP, Sets meta bar */}
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold tabular-nums">
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
              <Clock className="w-3.5 h-3.5" style={{ color: 'var(--text-secondary)' }} />
              {session.estimatedMinutes} min
            </span>
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
              <Sparkles className="w-3.5 h-3.5" />
              +{session.xpReward} XP
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>
              {completedSets}/{totalSets} sets done
            </span>
          </div>

          <div className="w-full sm:w-32 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-subtle)' }}>
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>
        </div>
      </section>

      {/* Sticky Rest Timer Bar */}
      <section
        className="sticky top-[56px] md:top-[72px] z-20 rounded-[20px] p-3.5 border backdrop-blur-md space-y-2.5"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--card) 94%, transparent)',
          borderColor: restRunning
            ? 'color-mix(in srgb, var(--accent) 60%, transparent)'
            : 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: restRunning ? 'var(--accent)' : 'var(--accent-soft)',
                color: restRunning ? 'var(--accent-text)' : 'var(--accent)',
              }}
            >
              <Timer className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                Rest timer
              </p>
              <p
                className="text-lg font-extrabold leading-tight tabular-nums"
                style={{ color: restRunning || restFinished ? 'var(--accent)' : 'var(--text-primary)' }}
                data-testid="rest-timer-display"
              >
                {restRunning
                  ? formatClock(restRemainingSec)
                  : restFinished
                    ? '00:00 · Go!'
                    : '01:30'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => startRestTimer(90)}
              className="min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
            >
              Start 90s
            </button>
            <button
              type="button"
              onClick={resetRestTimer}
              aria-label="Reset rest timer"
              className="min-h-[38px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {restRunning && (
          <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-subtle)' }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.round(restProgress * 100)}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>
        )}
      </section>

      {/* Warm-Up Card */}
      <section
        className="rounded-[22px] p-4 sm:p-5 border flex items-start gap-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          <Flame className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            Warm-up
          </h2>
          <p className="text-sm leading-relaxed mt-1" style={{ color: 'var(--text-primary)' }}>
            {session.warmup}
          </p>
        </div>
      </section>

      {/* Exercise Cards */}
      <div className="space-y-4">
        {session.exercises.map((ex, idx) => {
          const doneCount = ex.sets.filter((s) => s.logged).length;
          return (
            <article
              key={ex.slotId}
              className="rounded-[24px] p-4 sm:p-5 border space-y-4"
              style={{
                backgroundColor: 'var(--card)',
                borderColor:
                  doneCount === ex.sets.length && ex.sets.length > 0
                    ? 'color-mix(in srgb, var(--accent) 55%, transparent)'
                    : 'var(--border-subtle)',
              }}
            >
              {/* Card Header: Exercise #, muscle, equipment, name + Swap button */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                    <span
                      className="px-2 py-0.5 rounded-md tabular-nums shrink-0"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate" style={{ color: 'var(--accent)' }}>
                      {ex.musclesWorked}
                    </span>
                  </div>
                  <h2
                    className="text-lg font-extrabold tracking-tight leading-snug"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {ex.name}
                  </h2>
                  <p className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                    {ex.equipment}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSwapQuery('');
                    setSwapTarget(ex);
                  }}
                  className="min-h-[36px] px-3 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span className="hidden sm:inline">Swap exercise</span>
                  <span className="sm:hidden">Swap</span>
                </button>
              </div>

              {/* Sets, rep range, rest time */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums">
                <span
                  className="px-2.5 py-1 rounded-lg"
                  style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--text-primary)' }}
                >
                  {ex.targetSets} sets
                </span>
                <span
                  className="px-2.5 py-1 rounded-lg"
                  style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--text-primary)' }}
                >
                  {ex.repRange} reps
                </span>
                <span
                  className="px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
                  style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--text-secondary)' }}
                >
                  <Clock className="w-3 h-3" /> {ex.restLabel}
                </span>
              </div>

              {/* Form Tip */}
              <div
                className="rounded-xl p-3 flex items-start gap-2"
                style={{ backgroundColor: 'var(--surface-subtle)' }}
              >
                <Target className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>Form tip:</strong> {ex.formTips}
                </p>
              </div>

              {/* Sets Table */}
              <div className="space-y-2">
                <div
                  className="grid grid-cols-[44px_1fr_1fr_84px] gap-2 px-1 text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <span>Set</span>
                  <span>Weight (kg)</span>
                  <span>Reps</span>
                  <span className="text-right">Status</span>
                </div>

                {ex.sets.map((s) => (
                  <div
                    key={s.setNumber}
                    className="grid grid-cols-[44px_1fr_1fr_84px] gap-2 items-center p-1.5 rounded-2xl border transition-colors"
                    style={{
                      backgroundColor: s.logged ? 'var(--accent-soft)' : 'var(--surface-subtle)',
                      borderColor: s.logged
                        ? 'color-mix(in srgb, var(--accent) 45%, transparent)'
                        : 'transparent',
                    }}
                  >
                    <span
                      className="text-xs font-extrabold tabular-nums text-center"
                      style={{ color: s.logged ? 'var(--accent)' : 'var(--text-secondary)' }}
                    >
                      {s.setNumber}
                    </span>

                    <input
                      type="text"
                      inputMode="decimal"
                      pattern="[0-9]*[.]?[0-9]*"
                      enterKeyHint="next"
                      aria-label={`${ex.name} set ${s.setNumber} weight in kg`}
                      placeholder="kg"
                      value={s.weightKg}
                      onFocus={(e) => handleInputFocus(e.currentTarget.parentElement)}
                      onChange={(e) =>
                        handleNumericChange(ex.slotId, s.setNumber, 'weightKg', e.target.value)
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border text-sm font-bold tabular-nums text-center focus:outline-none focus:ring-2 focus:ring-[#39E58C]/60"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />

                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      enterKeyHint="done"
                      aria-label={`${ex.name} set ${s.setNumber} reps`}
                      placeholder="reps"
                      value={s.reps}
                      onFocus={(e) => handleInputFocus(e.currentTarget.parentElement)}
                      onChange={(e) =>
                        handleNumericChange(ex.slotId, s.setNumber, 'reps', e.target.value)
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border text-sm font-bold tabular-nums text-center focus:outline-none focus:ring-2 focus:ring-[#39E58C]/60"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />

                    <button
                      type="button"
                      onClick={() => logSessionSet(ex.slotId, s.setNumber)}
                      aria-pressed={s.logged}
                      aria-label={
                        s.logged
                          ? `${ex.name} set ${s.setNumber} done`
                          : `Log ${ex.name} set ${s.setNumber}`
                      }
                      className="min-h-[42px] px-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition-all active:scale-95"
                      style={{
                        backgroundColor: s.logged ? '#39E58C' : 'var(--card-elevated)',
                        color: s.logged ? '#07130C' : 'var(--text-primary)',
                        border: s.logged ? '1px solid #39E58C' : '1px solid var(--border-subtle)',
                      }}
                    >
                      {s.logged ? (
                        <>
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                          <span>Done</span>
                        </>
                      ) : (
                        <span>Log</span>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      {/* Finish Workout Footer */}
      <section
        className="rounded-[24px] p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <p className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
            All done with {session.dayTitle}?
          </p>
          <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {completedSets} of {totalSets} sets logged · Every set saves automatically on this device.
          </p>
        </div>

        <button
          type="button"
          onClick={handleFinish}
          className="min-h-[46px] px-6 rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 shrink-0 transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Finish workout</span>
        </button>
      </section>

      {/* Swap Exercise Sheet / Modal */}
      {swapTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setSwapTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Swap ${swapTarget.name}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[82vh] rounded-t-[28px] sm:rounded-[28px] border flex flex-col overflow-hidden"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div
              className="p-4 sm:p-5 border-b flex items-center justify-between gap-3"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                  Swap exercise
                </p>
                <h3 className="text-base font-extrabold truncate mt-0.5" style={{ color: 'var(--text-primary)' }}>
                  Replace {swapTarget.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSwapTarget(null)}
                aria-label="Close swap modal"
                className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 pb-2">
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text-secondary)' }}
                />
                <input
                  type="search"
                  value={swapQuery}
                  onChange={(e) => setSwapQuery(e.target.value)}
                  placeholder="Search replacement exercise..."
                  className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border text-sm focus:outline-none"
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 pt-2 space-y-2">
              {swapOptions.length === 0 ? (
                <p className="text-xs text-center py-6" style={{ color: 'var(--text-secondary)' }}>
                  No matching exercises found.
                </p>
              ) : (
                swapOptions.map((alt) => (
                  <button
                    key={alt.id}
                    type="button"
                    onClick={() => {
                      swapSessionExercise(swapTarget.slotId, alt);
                      setSwapTarget(null);
                    }}
                    className="w-full p-3.5 rounded-2xl border text-left transition-colors hover:border-[#39E58C]/60"
                    style={{
                      backgroundColor: 'var(--surface-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                      {alt.name}
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      <span style={{ color: 'var(--accent)' }}>{alt.musclesWorked}</span> · {alt.equipment}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
