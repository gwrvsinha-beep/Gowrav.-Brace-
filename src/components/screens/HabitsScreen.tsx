import { AlertCircle, ArrowLeft, Check, Edit3, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useBraceStore } from '../../store/useBraceStore';
import type { Habit, HabitCategory, HabitDifficulty } from '../../types';
import { getHabitXp, toLocalDateKey } from '../../utils/xp';
import { EmptyStateCard } from '../ui/StateViews';

const CATEGORIES: HabitCategory[] = [
  'Health & Fitness',
  'Nutrition',
  'Sleep & Recovery',
  'Mobility',
  'Mindset',
];

const DIFFICULTIES: Array<{ id: HabitDifficulty; label: string; xp: number }> = [
  { id: 'easy', label: 'Easy', xp: 10 },
  { id: 'medium', label: 'Medium', xp: 20 },
  { id: 'hard', label: 'Hard', xp: 30 },
];

const TRIGGER_PRESETS = [
  'upon waking',
  'after morning coffee',
  'after breakfast',
  'midday break',
  'after lunch',
  'post-workout',
  'after dinner',
  'before bed',
];

export function HabitsScreen() {
  const profile = useBraceStore((s) => s.profile);
  const habits = useBraceStore((s) => s.habits);
  const lastHabitRotationDate = useBraceStore((s) => s.lastHabitRotationDate);
  const habitRotationCount = useBraceStore((s) => s.habitRotationCount);
  const toggleHabitToday = useBraceStore((s) => s.toggleHabitToday);
  const addHabit = useBraceStore((s) => s.addHabit);
  const updateHabit = useBraceStore((s) => s.updateHabit);
  const deleteHabit = useBraceStore((s) => s.deleteHabit);
  const updateCustomGoal = useBraceStore((s) => s.updateCustomGoal);
  const checkAndRotateDailyHabits = useBraceStore((s) => s.checkAndRotateDailyHabits);
  const habitsGenerating = useBraceStore((s) => s.habitsGenerating);
  const habitsError = useBraceStore((s) => s.habitsError);
  const closeSubView = useBraceStore((s) => s.closeSubView);

  const [showForm, setShowForm] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HabitCategory>('Health & Fitness');
  const [difficulty, setDifficulty] = useState<HabitDifficulty>('easy');
  const [trigger, setTrigger] = useState('after breakfast');
  const [formError, setFormError] = useState('');
  const [goalDraft, setGoalDraft] = useState(profile.customGoalText || '');
  const [goalSavedNotice, setGoalSavedNotice] = useState('');

  useEffect(() => {
    setGoalDraft(profile.customGoalText || '');
  }, [profile.customGoalText]);

  const todayKey = toLocalDateKey();

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = goalDraft.trim();
    if (!cleaned) return;
    updateCustomGoal(cleaned, true);
    setGoalSavedNotice('Building fresh AI habits around your goal…');
    window.setTimeout(() => setGoalSavedNotice(''), 3000);
  };

  const handleRotateDaily = async () => {
    const ok = await checkAndRotateDailyHabits(true);
    if (ok) {
      setGoalSavedNotice('Atlas AI built a fresh daily habit set for your goal.');
      window.setTimeout(() => setGoalSavedNotice(''), 3000);
    }
  };

  const openNewForm = () => {
    setEditingHabit(null);
    setTitle('');
    setCategory('Health & Fitness');
    setDifficulty('easy');
    setTrigger('after breakfast');
    setFormError('');
    setShowForm(true);
  };

  const openEditForm = (habit: Habit) => {
    setEditingHabit(habit);
    setTitle(habit.title);
    setCategory(habit.category);
    setDifficulty(habit.difficulty);
    setTrigger(habit.trigger);
    setFormError('');
    setShowForm(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a habit title.');
      return;
    }
    if (editingHabit) {
      updateHabit(editingHabit.id, {
        title: title.trim(),
        category,
        difficulty,
        trigger: trigger.trim() || 'after breakfast',
      });
    } else {
      addHabit({
        title: title.trim(),
        category,
        difficulty,
        trigger: trigger.trim() || 'after breakfast',
      });
    }
    setShowForm(false);
    setEditingHabit(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={closeSubView}
            aria-label="Back to Home"
            className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#1C1B1A] hover:bg-[#262523] flex items-center justify-center text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
              Daily Habits
            </h1>
            <p className="text-xs text-[#8A8886]">
              Atlas-generated and custom trigger routines
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="min-h-[44px] px-4 rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New Habit
        </button>
      </div>

      <section className="rounded-[24px] bg-[#1C1B1A] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Your Goal</h2>
            <p className="text-xs text-[#8A8886] tabular-nums">
              Daily set · {lastHabitRotationDate || todayKey} · Set #{habitRotationCount || 1} · Atlas swaps habits every day
            </p>
          </div>
          <button
            type="button"
            disabled={habitsGenerating}
            onClick={() => void handleRotateDaily()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0B0B] hover:bg-[#262523] disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {habitsGenerating ? (
              <RefreshCw className="w-3.5 h-3.5 text-[#3F8F77] animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-[#3F8F77]" />
            )}
            {habitsGenerating ? 'Generating…' : 'New AI Set'}
          </button>
        </div>

        <form onSubmit={handleSaveGoal} className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="hab-goal-input" className="sr-only">
            Personal goal
          </label>
          <input
            id="hab-goal-input"
            type="text"
            value={goalDraft}
            onChange={(e) => setGoalDraft(e.target.value)}
            placeholder="e.g. Run a 5K without stopping"
            className="flex-1 min-h-[44px] px-4 rounded-2xl bg-[#0B0B0B] border border-white/10 text-white text-sm placeholder:text-[#8A8886]/70 focus:outline-none focus:border-white/40"
          />
          <button
            type="submit"
            disabled={!goalDraft.trim() || habitsGenerating}
            className="min-h-[44px] px-4 rounded-2xl bg-[#3F8F77] disabled:opacity-40 text-white text-xs font-bold hover:bg-[#3F8F77]/90 transition-colors whitespace-nowrap"
          >
            {habitsGenerating ? 'Generating…' : 'Save & Generate'}
          </button>
        </form>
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
              onClick={() => void handleRotateDaily()}
              className="min-h-[34px] px-3 rounded-xl bg-[#3F8F77] text-white text-xs font-bold shrink-0 hover:bg-[#367c67]"
            >
              Retry
            </button>
          </div>
        )}
        {goalSavedNotice && !habitsError && (
          <p className="text-xs text-[#3F8F77] font-medium">{goalSavedNotice}</p>
        )}
      </section>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="rounded-[24px] bg-[#1C1B1A] p-6 space-y-4 border border-white/10"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">
              {editingHabit ? 'Edit Habit' : 'Create Habit'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs text-[#8A8886] hover:text-white min-h-[36px] px-2"
            >
              Cancel
            </button>
          </div>

          <div>
            <label htmlFor="hab-title" className="block text-xs text-[#8A8886] mb-1.5">
              Habit title
            </label>
            <input
              id="hab-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="e.g. 10-minute morning walk"
              className="w-full min-h-[46px] px-4 rounded-2xl bg-[#0B0B0B] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
            />
            {formError && <p className="text-xs text-white mt-1.5">{formError}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="hab-cat" className="block text-xs text-[#8A8886] mb-1.5">
                Category
              </label>
              <select
                id="hab-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as HabitCategory)}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[#0B0B0B] border border-white/10 text-white text-sm focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs text-[#8A8886] mb-1.5">Difficulty</span>
              <div className="grid grid-cols-3 gap-2">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDifficulty(d.id)}
                    className={`min-h-[46px] rounded-2xl text-xs font-semibold transition-colors ${
                      difficulty === d.id
                        ? 'bg-[#3F8F77] text-white'
                        : 'bg-[#0B0B0B] text-[#8A8886] hover:text-white'
                    }`}
                  >
                    {d.label} (+{d.xp})
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="hab-trigger" className="block text-xs text-[#8A8886] mb-1.5">
              Trigger anchor
            </label>
            <input
              id="hab-trigger"
              type="text"
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
              placeholder="e.g. after breakfast"
              className="w-full min-h-[46px] px-4 rounded-2xl bg-[#0B0B0B] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {TRIGGER_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTrigger(preset)}
                  className={`px-3 py-1.5 rounded-xl text-xs transition-colors ${
                    trigger === preset
                      ? 'bg-white text-[#0B0B0B] font-semibold'
                      : 'bg-[#0B0B0B] text-[#8A8886] hover:text-white'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors"
          >
            {editingHabit ? 'Save Changes' : 'Add Habit'}
          </button>
        </form>
      )}

      {habits.length === 0 ? (
        <EmptyStateCard
          title="No habits configured"
          description="Create your first small daily habit tied to a meal or routine trigger."
          actionLabel="Create Habit"
          onAction={openNewForm}
        />
      ) : (
        <div className="space-y-3">
          {habits.map((habit) => {
            const doneToday = habit.completedDates.includes(todayKey);

            return (
              <div
                key={habit.id}
                className="rounded-[24px] bg-[#1C1B1A] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleHabitToday(habit.id)}
                    aria-label={`Toggle ${habit.title}`}
                    aria-pressed={doneToday}
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                      doneToday
                        ? 'bg-[#3F8F77] text-white'
                        : 'bg-[#0B0B0B] text-[#8A8886] hover:text-white'
                    }`}
                  >
                    <Check className="w-5 h-5" />
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p
                        className={`text-base font-semibold ${
                          doneToday ? 'text-[#8A8886] line-through' : 'text-white'
                        }`}
                      >
                        {habit.title}
                      </p>
                      {!habit.accepted && (
                        <button
                          type="button"
                          onClick={() => updateHabit(habit.id, { accepted: true })}
                          className="text-xs font-semibold text-[#3F8F77] underline"
                        >
                          Accept Atlas Habit
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-[#8A8886] mt-1 tabular-nums">
                      {habit.source === 'atlas' ? 'Daily · Atlas' : 'Pinned · Custom'} ·{' '}
                      {habit.category} · {habit.difficulty} (+{getHabitXp(habit.difficulty)} XP) ·{' '}
                      {habit.trigger}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditForm(habit)}
                    aria-label={`Edit ${habit.title}`}
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-[#0B0B0B] hover:bg-[#262523] text-[#8A8886] hover:text-white flex items-center justify-center transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteHabit(habit.id)}
                    aria-label={`Delete ${habit.title}`}
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-[#0B0B0B] hover:bg-[#262523] text-[#8A8886] hover:text-white flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
