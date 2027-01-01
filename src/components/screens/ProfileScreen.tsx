import {
  AlertCircle,
  Award,
  ChevronRight,
  Database,
  History,
  RefreshCw,
  Settings,
  Sliders,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { habitService, formatGoalLabel } from '../../services/habitService';
import {
  ONBOARDING_GOAL_LABEL,
  formatSafetySummary,
  sanitizeDigits,
} from '../../services/onboardingPlanService';
import { playHabitTickSound } from '../../services/soundService';
import { useBraceStore } from '../../store/useBraceStore';
import type { AtlasPersonality, UnitsSystem } from '../../types';
import { getLevelProgress, sumXpEvents } from '../../utils/xp';
import { BadgeArtwork } from '../ui/BadgeArtwork';
import { EmptyStateCard } from '../ui/StateViews';

type SettingsTab = 'xp' | 'onboarding' | 'atlas';

export function ProfileScreen() {
  const profile = useBraceStore((s) => s.profile);
  const habits = useBraceStore((s) => s.habits);
  const archivedHabits = useBraceStore((s) => s.archivedHabits);
  const lastHabitRotationDate = useBraceStore((s) => s.lastHabitRotationDate);
  const xpEvents = useBraceStore((s) => s.xpEvents);
  const personalBests = useBraceStore((s) => s.personalBests);
  const settings = useBraceStore((s) => s.settings);
  const habitsGenerating = useBraceStore((s) => s.habitsGenerating);
  const habitsError = useBraceStore((s) => s.habitsError);

  const openSubView = useBraceStore((s) => s.openSubView);
  const updateProfileStats = useBraceStore((s) => s.updateProfileStats);
  const updateCustomGoal = useBraceStore((s) => s.updateCustomGoal);
  const checkAndRotateDailyHabits = useBraceStore((s) => s.checkAndRotateDailyHabits);
  const updateSettings = useBraceStore((s) => s.updateSettings);
  const clearChat = useBraceStore((s) => s.clearChat);
  const resetAllData = useBraceStore((s) => s.resetAllData);
  const reopenOnboarding = useBraceStore((s) => s.reopenOnboarding);
  const deleteOnboardingAnswers = useBraceStore((s) => s.deleteOnboardingAnswers);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('xp');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteAnswers, setConfirmDeleteAnswers] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState('');
  const [goalDraft, setGoalDraft] = useState(profile.customGoalText || '');
  const [weightInput, setWeightInput] = useState(String(profile.weightKg));

  useEffect(() => {
    setGoalDraft(profile.customGoalText || '');
  }, [profile.customGoalText]);

  useEffect(() => {
    setWeightInput(String(profile.weightKg));
  }, [profile.weightKg]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen]);

  const totalXp = sumXpEvents(xpEvents);
  const levelProgress = getLevelProgress(totalXp);
  const streak = habitService.calculateCurrentStreak(habits, new Date(), archivedHabits);

  const isImperial = settings.units === 'imperial';
  const soundEnabled = settings.soundEffectsEnabled !== false;
  const weightDisplay = isImperial
    ? `${Math.round(profile.weightKg * 2.20462)} lb`
    : `${profile.weightKg} kg`;
  const heightDisplay = isImperial
    ? `${Math.round(profile.heightCm / 2.54)} in`
    : `${profile.heightCm} cm`;

  const achievements = [
    { label: '7-Day Streak', unlocked: streak >= 7 || xpEvents.some((e) => e.referenceId === 'streak_7') },
    { label: '15-Day Streak', unlocked: streak >= 15 || xpEvents.some((e) => e.referenceId === 'streak_15') },
    { label: 'Power Milestone PB', unlocked: xpEvents.some((e) => e.type === 'power_milestone') },
    { label: 'Guardian Rank', unlocked: levelProgress.currentLevel.level >= 2 },
  ];

  const notifyFeedback = (msg: string) => {
    setFeedbackNotice(msg);
    window.setTimeout(() => setFeedbackNotice(''), 2800);
  };

  const savedAnswers = profile.onboardingAnswers;
  const onboardingSummaryItems: Array<{ label: string; value: string }> = savedAnswers
    ? [
        { label: 'Name', value: savedAnswers.name },
        { label: 'Main Goal', value: ONBOARDING_GOAL_LABEL[savedAnswers.mainGoal] ?? savedAnswers.mainGoal },
        { label: 'Age', value: savedAnswers.ageYears ? `${savedAnswers.ageYears} yrs` : savedAnswers.ageRange.replaceAll('_', ' ') },
        { label: 'Height', value: savedAnswers.heightCm ? `${savedAnswers.heightCm} cm` : 'Skipped' },
        { label: 'Weight', value: savedAnswers.weightKg ? `${savedAnswers.weightKg} kg` : 'Skipped' },
        { label: 'Experience', value: savedAnswers.experience },
        { label: 'Location', value: savedAnswers.trainingLocation },
        { label: 'Equipment', value: savedAnswers.equipment.map((e) => e.replaceAll('_', ' ')).join(', ') },
        { label: 'Schedule', value: `${savedAnswers.daysPerWeek} days/wk · ${savedAnswers.sessionMinutes} min` },
        { label: 'Health & Safety', value: formatSafetySummary(savedAnswers) },
      ]
    : [
        { label: 'Name', value: profile.name },
        { label: 'Goal', value: formatGoalLabel(profile.goal) },
        { label: 'Experience', value: profile.experience },
        { label: 'Schedule', value: `${profile.daysPerWeek} days/wk` },
        { label: 'Height', value: `${profile.heightCm} cm` },
        { label: 'Weight', value: `${profile.weightKg} kg` },
        { label: 'Injuries / Limits', value: profile.injuriesOrLimits || 'None' },
      ];

  const handleWeightInputChange = (raw: string) => {
    const cleaned = sanitizeDigits(raw, 3);
    setWeightInput(cleaned);
    const n = Number(cleaned);
    if (cleaned && n >= 30 && n <= 250) {
      updateProfileStats({ weightKg: n });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with single Settings gear icon at top left */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setSettingsTab('xp');
            setSettingsOpen(true);
          }}
          aria-label="Open settings"
          title="Settings: XP history, onboarding answers & Atlas preferences"
          className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#1C1B1A] hover:bg-[#262523] border border-white/10 flex items-center justify-center text-white transition-colors shrink-0"
        >
          <Settings className="w-5 h-5" />
        </button>
        <h1 className="text-3xl font-bold text-white tracking-tight">Profile</h1>
      </div>

      {/* Athlete Header Card */}
      <section className="rounded-[24px] bg-[#1C1B1A] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#0B0B0B] border border-white/10 flex items-center justify-center text-xl font-bold text-white shrink-0">
            {profile.avatarInitials}
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">{profile.name}</h2>
            <p className="text-xs text-[#8A8886] mt-0.5">
              {formatGoalLabel(profile.goal)} · {profile.daysPerWeek} days/wk
            </p>
            <p className="text-xs font-semibold text-[#3F8F77] mt-1 tabular-nums">
              {totalXp.toLocaleString()} Total XP · Peak Vol {personalBests.maxSessionVolumeKg} kg · Peak RPE {personalBests.maxSessionRpe || '—'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openSubView('levels')}
          className="rounded-2xl bg-[#0B0B0B] hover:bg-[#262523] p-3 px-4 flex items-center gap-3 transition-colors self-start sm:self-auto"
        >
          <BadgeArtwork level={levelProgress.currentLevel} size="xs" />
          <div className="text-left">
            <p className="text-xs text-[#8A8886]">Level {levelProgress.currentLevel.level}</p>
            <p className="text-sm font-bold text-white">{levelProgress.currentLevel.name}</p>
          </div>
          <ChevronRight className="w-4 h-4 text-[#8A8886]" />
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-6">
          <section className="rounded-[24px] bg-[#1C1B1A] p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-white">Personal Goal</h3>
              <span className="text-xs text-[#8A8886] tabular-nums">
                {lastHabitRotationDate ? `Updated ${lastHabitRotationDate}` : 'Daily AI set active'}
              </span>
            </div>
            <label htmlFor="prof-goal" className="block text-xs text-[#8A8886]">
              Atlas AI builds a fresh set of daily habits around this goal every day.
            </label>
            <input
              id="prof-goal"
              type="text"
              value={goalDraft}
              onChange={(e) => setGoalDraft(e.target.value)}
              placeholder="What goal are you aiming for?"
              className="w-full min-h-[44px] px-4 rounded-2xl bg-[#0B0B0B] border border-white/10 text-white text-sm placeholder:text-[#8A8886]/70 focus:outline-none focus:border-white/40"
            />
            <div className="flex flex-wrap gap-2 pt-0.5">
              <button
                type="button"
                disabled={!goalDraft.trim() || habitsGenerating}
                onClick={() => {
                  updateCustomGoal(goalDraft.trim(), true);
                  notifyFeedback('Generating fresh AI habits for your goal…');
                }}
                className="min-h-[42px] px-4 rounded-2xl bg-[#3F8F77] disabled:opacity-40 text-white text-xs font-bold hover:bg-[#3F8F77]/90 transition-colors"
              >
                {habitsGenerating ? 'Generating…' : 'Update & Generate'}
              </button>
              <button
                type="button"
                disabled={habitsGenerating}
                onClick={async () => {
                  const ok = await checkAndRotateDailyHabits(true);
                  if (ok) notifyFeedback('Atlas AI created a new habit set for today.');
                }}
                className="min-h-[42px] px-4 rounded-2xl bg-[#0B0B0B] hover:bg-[#262523] disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
              >
                {habitsGenerating ? (
                  <RefreshCw className="w-3.5 h-3.5 text-[#3F8F77] animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#3F8F77]" />
                )}
                New AI Set
              </button>
            </div>
            {habitsError && (
              <div
                role="alert"
                className="rounded-2xl bg-[#0B0B0B] border border-amber-500/40 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-white/90">{habitsError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void checkAndRotateDailyHabits(true)}
                  className="text-xs font-bold text-[#3F8F77] shrink-0"
                >
                  Retry
                </button>
              </div>
            )}
            {feedbackNotice && !habitsError && (
              <p className="text-xs text-[#3F8F77] font-medium pt-0.5">{feedbackNotice}</p>
            )}
          </section>
        </div>

        <div className="lg:col-span-6 space-y-6">
          <section className="rounded-[24px] bg-[#1C1B1A] p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">Body Stats &amp; Limits</h3>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#0B0B0B] p-3.5">
                <p className="text-xs text-[#8A8886]">Weight</p>
                <p className="text-base font-bold text-white tabular-nums mt-0.5">
                  {weightDisplay}
                </p>
              </div>
              <div className="rounded-2xl bg-[#0B0B0B] p-3.5">
                <p className="text-xs text-[#8A8886]">Height</p>
                <p className="text-base font-bold text-white tabular-nums mt-0.5">
                  {heightDisplay}
                </p>
              </div>
              <div className="rounded-2xl bg-[#0B0B0B] p-3.5">
                <p className="text-xs text-[#8A8886]">Limits</p>
                <p className="text-sm font-semibold text-white truncate mt-0.5">
                  {profile.injuriesOrLimits}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label htmlFor="prof-weight" className="block text-xs text-[#8A8886] mb-1">
                  Update Weight (kg)
                </label>
                <input
                  id="prof-weight"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={3}
                  value={weightInput}
                  onChange={(e) => handleWeightInputChange(e.target.value)}
                  onBlur={() => setWeightInput(String(profile.weightKg))}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0B0B] border border-white/10 text-white text-sm tabular-nums focus:outline-none focus:border-[#3F8F77]"
                />
              </div>
              <div>
                <label htmlFor="prof-limits" className="block text-xs text-[#8A8886] mb-1">
                  Injuries / Limits
                </label>
                <input
                  id="prof-limits"
                  type="text"
                  value={profile.injuriesOrLimits}
                  onChange={(e) => updateProfileStats({ injuriesOrLimits: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0B0B] border border-white/10 text-white text-sm focus:outline-none focus:border-[#3F8F77]"
                />
              </div>
            </div>
          </section>

          <section className="rounded-[24px] bg-[#1C1B1A] p-6 space-y-3">
            <h3 className="text-lg font-bold text-white">Achievements</h3>
            <div className="grid grid-cols-2 gap-2.5">
              {achievements.map((ach) => (
                <div
                  key={ach.label}
                  className={`rounded-2xl p-3.5 flex items-center gap-2.5 ${
                    ach.unlocked ? 'bg-[#0B0B0B] text-white' : 'bg-[#0B0B0B]/50 text-[#8A8886]'
                  }`}
                >
                  <Award
                    className={`w-4 h-4 shrink-0 ${
                      ach.unlocked ? 'text-[#3F8F77]' : 'text-[#8A8886]/50'
                    }`}
                  />
                  <span className="text-xs font-semibold">{ach.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[24px] bg-[#1C1B1A] p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0B0B0B] flex items-center justify-center shrink-0">
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#3F8F77]" />
                ) : (
                  <VolumeX className="w-4 h-4 text-[#8A8886]" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">Sound effects</p>
                <p className="text-xs text-[#8A8886] truncate">
                  Habit tick chime &amp; light haptic
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              aria-label="Sound effects"
              onClick={() => {
                const next = !soundEnabled;
                updateSettings({ soundEffectsEnabled: next });
                if (next) playHabitTickSound(true);
              }}
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F8F77] ${
                soundEnabled ? 'bg-[#3F8F77]' : 'bg-[#0B0B0B] border border-white/15'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                  soundEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </section>
        </div>
      </div>

      {/* Consolidated Settings Modal (XP History, Onboarding Answers/Data, Atlas Preferences) */}
      <AnimatePresence>
        {settingsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setSettingsOpen(false)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Profile Settings"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-xl max-h-[88dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[#1C1B1A] border border-white/10 overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5">
                  <Settings className="w-5 h-5 text-[#3F8F77]" />
                  <h2 className="text-lg font-bold text-white tracking-tight">Settings</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  aria-label="Close settings"
                  className="min-w-[38px] min-h-[38px] rounded-xl bg-[#0B0B0B] hover:bg-[#262523] flex items-center justify-center text-[#8A8886] hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 3 Tabs: XP History / Onboarding Data / Atlas */}
              <div className="px-5 pt-4 shrink-0">
                <div
                  role="tablist"
                  aria-label="Settings sections"
                  className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#0B0B0B]"
                >
                  {(
                    [
                      { id: 'xp', label: 'XP History', icon: History },
                      { id: 'onboarding', label: 'Answers', icon: Database },
                      { id: 'atlas', label: 'Atlas', icon: Sliders },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = settingsTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSettingsTab(tab.id)}
                        className={`min-h-[40px] px-2 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#3F8F77] text-white'
                            : 'text-[#8A8886] hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tab Body */}
              <div className="p-5 overflow-y-auto flex-1 space-y-4">
                {settingsTab === 'xp' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-white">XP History Log</p>
                      <span className="text-xs text-[#8A8886] tabular-nums">
                        {totalXp.toLocaleString()} XP · {xpEvents.length} events
                      </span>
                    </div>

                    {xpEvents.length === 0 ? (
                      <EmptyStateCard
                        title="No XP logged yet"
                        description="Complete a habit or workout session to record your first XP event."
                      />
                    ) : (
                      <div className="space-y-2">
                        {xpEvents.slice(0, 40).map((ev) => (
                          <div
                            key={ev.id}
                            className="rounded-2xl bg-[#0B0B0B] px-4 py-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-white truncate">{ev.label}</p>
                              <p className="text-[11px] text-[#8A8886] mt-0.5 tabular-nums">
                                {ev.dateKey} · {ev.type.replaceAll('_', ' ')}
                              </p>
                            </div>
                            <span className="text-xs font-bold text-[#3F8F77] tabular-nums shrink-0">
                              +{ev.amount} XP
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {settingsTab === 'onboarding' && (
                  <div className="space-y-5">
                    <div>
                      <p className="text-sm font-bold text-white">Saved Onboarding Answers</p>
                      <p className="text-xs text-[#8A8886] mt-0.5">
                        Stored privately on this device. Edit or delete them anytime.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {onboardingSummaryItems.map((row) => (
                        <div key={row.label} className="rounded-2xl bg-[#0B0B0B] px-3.5 py-2.5">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8886]">
                            {row.label}
                          </p>
                          <p className="text-xs font-semibold text-white mt-0.5 capitalize truncate">
                            {row.value}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen(false);
                          reopenOnboarding();
                        }}
                        className="min-h-[42px] px-4 rounded-2xl bg-[#3F8F77] hover:bg-[#367c67] text-xs font-bold text-white transition-colors"
                      >
                        Edit Onboarding Answers
                      </button>

                      {!confirmDeleteAnswers ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAnswers(true)}
                          className="min-h-[42px] px-4 rounded-2xl bg-[#0B0B0B] hover:bg-[#262523] text-xs font-semibold text-[#8A8886] hover:text-white flex items-center gap-1.5 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete Answers
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteAnswers(false);
                              setSettingsOpen(false);
                              deleteOnboardingAnswers();
                            }}
                            className="min-h-[42px] px-4 rounded-2xl bg-white text-[#0B0B0B] text-xs font-bold"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteAnswers(false)}
                            className="min-h-[42px] px-3 rounded-2xl bg-[#0B0B0B] text-xs text-[#8A8886]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="pt-4 border-t border-white/10 space-y-3">
                      <p className="text-xs font-semibold text-[#8A8886]">Other Data Controls</p>
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            clearChat();
                            notifyFeedback('Atlas chat history cleared.');
                          }}
                          className="min-h-[42px] px-4 rounded-2xl bg-[#0B0B0B] hover:bg-[#262523] text-xs font-semibold text-white transition-colors"
                        >
                          Clear Chat
                        </button>

                        {!confirmReset ? (
                          <button
                            type="button"
                            onClick={() => setConfirmReset(true)}
                            className="min-h-[42px] px-4 rounded-2xl bg-[#0B0B0B] hover:bg-[#262523] text-xs font-semibold text-[#8A8886] hover:text-white flex items-center gap-1.5 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Reset All Data
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmReset(false);
                                setSettingsOpen(false);
                                resetAllData();
                              }}
                              className="min-h-[42px] px-4 rounded-2xl bg-white text-[#0B0B0B] text-xs font-bold"
                            >
                              Confirm Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmReset(false)}
                              className="min-h-[42px] px-3 rounded-2xl bg-[#0B0B0B] text-xs text-[#8A8886]"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                      {feedbackNotice && (
                        <p className="text-xs text-[#3F8F77] font-medium">{feedbackNotice}</p>
                      )}
                    </div>
                  </div>
                )}

                {settingsTab === 'atlas' && (
                  <div className="space-y-5">
                    <div>
                      <p className="text-sm font-bold text-white mb-1">Atlas Coaching Style</p>
                      <p className="text-xs text-[#8A8886] mb-3">
                        Choose how Atlas speaks to you in chat and daily tips.
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {(['Balanced', 'Tough', 'Gentle'] as AtlasPersonality[]).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => updateSettings({ atlasPersonality: p })}
                            className={`min-h-[44px] rounded-2xl text-xs font-semibold transition-colors ${
                              settings.atlasPersonality === p
                                ? 'bg-[#3F8F77] text-white'
                                : 'bg-[#0B0B0B] text-[#8A8886] hover:text-white'
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-white/10">
                      <p className="text-sm font-bold text-white mb-1">Units</p>
                      <p className="text-xs text-[#8A8886] mb-3">
                        Switch between metric and imperial measurements.
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {(['metric', 'imperial'] as UnitsSystem[]).map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => updateSettings({ units: u })}
                            className={`min-h-[44px] rounded-2xl text-xs font-semibold transition-colors ${
                              settings.units === u
                                ? 'bg-white text-[#0B0B0B]'
                                : 'bg-[#0B0B0B] text-[#8A8886] hover:text-white'
                            }`}
                          >
                            {u === 'metric' ? 'Metric (kg / cm)' : 'Imperial (lb / in)'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
