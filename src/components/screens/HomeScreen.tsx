import { AlertCircle, ArrowRight, Check, Dumbbell, Edit3, Flame, MessageSquare, Plus, RefreshCw, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { atlasService } from '../../services/atlasService';
import { habitService } from '../../services/habitService';
import { getRecommendedSplit } from '../../services/workoutSplitsService';
import { useBraceStore } from '../../store/useBraceStore';
import { getHabitXp, getLevelProgress, sumXpEvents, toLocalDateKey } from '../../utils/xp';
import { BadgeArtwork } from '../ui/BadgeArtwork';
import { EmptyStateCard } from '../ui/StateViews';

export function HomeScreen() {
  const profile = useBraceStore((s) => s.profile);
  const habits = useBraceStore((s) => s.habits);
  const archivedHabits = useBraceStore((s) => s.archivedHabits);
  const sessions = useBraceStore((s) => s.sessions);
  const xpEvents = useBraceStore((s) => s.xpEvents);
  const settings = useBraceStore((s) => s.settings);
  const toggleHabitToday = useBraceStore((s) => s.toggleHabitToday);
  const updateCustomGoal = useBraceStore((s) => s.updateCustomGoal);
  const checkAndRotateDailyHabits = useBraceStore((s) => s.checkAndRotateDailyHabits);
  const habitsGenerating = useBraceStore((s) => s.habitsGenerating);
  const habitsError = useBraceStore((s) => s.habitsError);
  const setTab = useBraceStore((s) => s.setTab);
  const openSubView = useBraceStore((s) => s.openSubView);

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(profile.customGoalText);

  const todayKey = toLocalDateKey();
  const totalXp = sumXpEvents(xpEvents);
  const levelProgress = getLevelProgress(totalXp);
  const streak = habitService.calculateCurrentStreak(habits, new Date(), archivedHabits);
  const activeHabits = habits.filter((h) => h.accepted);
  const completedTodayCount = activeHabits.filter((h) =>
    h.completedDates.includes(todayKey)
  ).length;

  const recommendedSplit = getRecommendedSplit(profile);
  const quickTip = atlasService.getQuickTip({
    profile,
    level: levelProgress.currentLevel,
    totalXp,
    streak,
    habits,
    recentSessions: sessions,
    personality: settings.atlasPersonality,
  });

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalDraft.trim()) return;
    updateCustomGoal(goalDraft.trim(), true);
    setEditingGoal(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Greeting + Level Badge + XP Bar */}
      <section className="rounded-[24px] bg-[#1C1B1A] p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-[#8A8886]">{greeting}</p>
            <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight truncate mt-0.5">
              {profile.name}
            </h1>
            <p className="text-xs text-[#8A8886] mt-1 tabular-nums">
              Level {levelProgress.currentLevel.level} · {levelProgress.currentLevel.name} ·{' '}
              {totalXp.toLocaleString()} XP
            </p>
          </div>

          <button
            type="button"
            onClick={() => openSubView('levels')}
            aria-label={`View levels and badges (${levelProgress.currentLevel.name})`}
            className="p-2 rounded-2xl bg-[#0B0B0B] hover:bg-[#151413] transition-colors flex flex-col items-center shrink-0 min-w-[76px]"
          >
            <BadgeArtwork level={levelProgress.currentLevel} size="sm" />
            <span className="text-[11px] font-medium text-[#8A8886] mt-1">
              {levelProgress.currentLevel.name}
            </span>
          </button>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-[#8A8886]">
              {levelProgress.isMaxLevel
                ? 'MAX LEVEL'
                : `Next: ${levelProgress.nextLevel?.name}`}
            </span>
            <span className="text-white font-semibold tabular-nums">
              {levelProgress.isMaxLevel
                ? `${totalXp.toLocaleString()} XP`
                : `${levelProgress.xpIntoCurrentLevel} / ${levelProgress.xpSpanForCurrentLevel} XP`}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#0B0B0B] overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-[#3F8F77]"
              initial={false}
              animate={{ width: `${Math.round(levelProgress.progressRatio * 100)}%` }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </div>

        {/* Typed Goal Row */}
        <div className="mt-5 pt-4 border-t border-white/10">
          {!editingGoal ? (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] text-[#8A8886]">Your Goal · Atlas rotates habits daily</p>
                <p className="text-sm font-semibold text-white truncate mt-0.5">
                  {profile.customGoalText || 'Tap Edit goal to tell Atlas what you want to achieve'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setGoalDraft(profile.customGoalText);
                  setEditingGoal(true);
                }}
                className="min-h-[38px] px-3 rounded-xl bg-[#0B0B0B] hover:bg-[#262523] text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit goal
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveGoal} className="space-y-2.5">
              <label htmlFor="home-goal-input" className="block text-xs text-[#8A8886]">
                Type the goal you want to achieve (Atlas will build fresh daily habits)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="home-goal-input"
                  type="text"
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  placeholder="e.g. Run a 5K without stopping in 8 weeks"
                  className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#0B0B0B] border border-white/15 text-white text-sm focus:outline-none focus:border-[#3F8F77]"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 rounded-xl bg-[#3F8F77] hover:bg-[#367c67] text-white text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    Save &amp; Generate
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingGoal(false)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#0B0B0B] text-xs text-[#8A8886] hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Desktop 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Today's Habits */}
        <section className="lg:col-span-7 rounded-[24px] bg-[#1C1B1A] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">
                Today&apos;s Habits
              </h2>
              <p className="text-xs text-[#8A8886] mt-0.5 tabular-nums">
                {completedTodayCount} of {activeHabits.length} completed · AI builds a new set daily
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={habitsGenerating}
                onClick={() => void checkAndRotateDailyHabits(true)}
                aria-label="Generate new AI daily habits"
                className="min-h-[40px] px-3 py-2 rounded-2xl bg-[#0B0B0B] hover:bg-[#262523] disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {habitsGenerating ? (
                  <RefreshCw className="w-3.5 h-3.5 text-[#3F8F77] animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#3F8F77]" />
                )}
                {habitsGenerating ? 'Generating…' : 'New AI Set'}
              </button>
              <button
                type="button"
                onClick={() => openSubView('habits')}
                className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-[#0B0B0B] hover:bg-[#262523] text-xs font-semibold text-white flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Manage
              </button>
            </div>
          </div>

          {habitsError && (
            <div
              role="alert"
              className="rounded-2xl bg-[#0B0B0B] border border-amber-500/40 px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-white/90 leading-snug">{habitsError}</p>
              </div>
              <button
                type="button"
                disabled={habitsGenerating}
                onClick={() => void checkAndRotateDailyHabits(true)}
                className="min-h-[34px] px-3 rounded-xl bg-[#3F8F77] text-white text-xs font-bold shrink-0 hover:bg-[#367c67] transition-colors"
              >
                Retry
              </button>
            </div>
          )}

          {activeHabits.length === 0 ? (
            <EmptyStateCard
              title="No active habits"
              description="Add a small habit tied to a daily trigger like after breakfast."
              actionLabel="Add Habit"
              onAction={() => openSubView('habits')}
            />
          ) : (
            <div className="space-y-2.5">
              {activeHabits.map((habit) => {
                const done = habit.completedDates.includes(todayKey);
                const xp = getHabitXp(habit.difficulty);
                return (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => toggleHabitToday(habit.id)}
                    aria-pressed={done}
                    className={`w-full min-h-[60px] px-4 py-3.5 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors ${
                      done
                        ? 'bg-[#0B0B0B]/70 border border-[#3F8F77]/40'
                        : 'bg-[#0B0B0B] hover:bg-[#151413] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          done
                            ? 'bg-[#3F8F77] text-white'
                            : 'border border-[#8A8886]/50 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold leading-snug ${
                            done ? 'text-[#8A8886] line-through' : 'text-white'
                          }`}
                        >
                          {habit.title}
                        </p>
                        <p className="text-xs text-[#8A8886] mt-0.5 truncate">
                          {habit.trigger} · {habit.category}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold tabular-nums shrink-0 ${
                        done ? 'text-[#3F8F77]' : 'text-white'
                      }`}
                    >
                      +{xp} XP
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Stack: Streak + Next Workout + Quick Atlas Tip */}
        <div className="lg:col-span-5 space-y-6">
          {/* Current Streak */}
          <section className="rounded-[24px] bg-[#1C1B1A] p-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#8A8886]">Current Streak</p>
              <p className="text-3xl font-bold text-white tabular-nums mt-1">
                {streak} {streak === 1 ? 'Day' : 'Days'}
              </p>
              <p className="text-xs text-[#3F8F77] mt-1">
                {streak >= 30
                  ? '30-Day Milestone Reached'
                  : streak >= 15
                    ? 'Next milestone: 30 Days (+250 XP)'
                    : streak >= 7
                      ? 'Next milestone: 15 Days (+100 XP)'
                      : 'Next milestone: 7 Days (+50 XP)'}
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#0B0B0B] flex items-center justify-center text-[#3F8F77] shrink-0">
              <Flame className="w-6 h-6" />
            </div>
          </section>

          {/* Recommended Split Card */}
          <section className="rounded-[24px] bg-[#1C1B1A] overflow-hidden">
            <div className="relative h-44 w-full bg-[#0B0B0B]">
              <img
                src={recommendedSplit.image}
                alt={recommendedSplit.name}
                className="w-full h-full object-cover object-[50%_18%]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1C1B1A] via-[#1C1B1A]/35 to-transparent" />
              <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#39E58C] keep-white">
                  Recommended Split
                </p>
                <span className="text-[11px] font-semibold text-white/90 keep-white tabular-nums">
                  {recommendedSplit.daysPerWeek} days/wk
                </span>
              </div>
            </div>
            <div className="p-6 pt-3 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-white tracking-tight">
                    {recommendedSplit.name}
                  </h2>
                  <p className="text-xs text-[#8A8886] mt-1">
                    {recommendedSplit.level} · {recommendedSplit.goal} · {recommendedSplit.muscleFrequency}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-[#0B0B0B] flex items-center justify-center text-white shrink-0">
                  <Dumbbell className="w-5 h-5" />
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => openSubView('split_detail', recommendedSplit.id)}
                  className="flex-1 min-h-[46px] px-4 rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors flex items-center justify-center gap-2"
                >
                  Open Split
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTab('workouts')}
                  className="min-h-[46px] px-4 rounded-2xl bg-[#0B0B0B] hover:bg-[#262523] text-white text-sm font-medium transition-colors"
                >
                  All Splits
                </button>
              </div>
            </div>
          </section>

          {/* Quick Atlas Tip */}
          <section className="rounded-[24px] bg-[#1C1B1A] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#8A8886]">Atlas Quick Tip</p>
              <button
                type="button"
                onClick={() => setTab('atlas')}
                className="text-xs font-semibold text-white hover:text-[#3F8F77] transition-colors flex items-center gap-1"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Open Chat
              </button>
            </div>
            <p className="text-sm text-white leading-relaxed">{quickTip}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
