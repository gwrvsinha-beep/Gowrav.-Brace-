import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  RotateCw,
  Send,
} from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { XP_CONFIG } from '../../config/xp.config';
import { formatExperienceLabel, formatGoalLabel } from '../../services/habitService';
import { useBraceStore } from '../../store/useBraceStore';
import type { Habit } from '../../types';
import { toLocalDateKey } from '../../utils/xp';

const SUGGESTED_QUESTIONS = [
  'Build my workout plan for this week',
  'Give me a quick 15-minute workout',
  'How do I fix a bench press plateau?',
  'Simple high-protein meal ideas',
  'How should I warm up before squats?',
  'How do I stay consistent on busy days?',
];

function formatTimeLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function getGreetingPrefix(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function AtlasAvatar({ size = 40 }: { size?: number }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-full border"
      style={{
        width: size,
        height: size,
        borderColor: 'var(--border-subtle)',
        backgroundColor: '#0B0B0B',
      }}
    >
      {!imgError ? (
        <img
          src="/assets/atlas/atlas_avatar.jpg"
          alt="Atlas coach avatar"
          loading="eager"
          decoding="sync"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <svg
          viewBox="0 0 40 40"
          className="h-full w-full"
          aria-hidden="true"
        >
          <rect width="40" height="40" fill="#141413" />
          <path
            d="M20 9L30 30H25.2L20 18.8L14.8 30H10L20 9Z"
            fill="#39E58C"
          />
          <rect x="15.5" y="23.5" width="9" height="2.6" rx="1.3" fill="#0B0B0B" />
        </svg>
      )}
    </div>
  );
}

/**
 * Renders inline **bold** segments safely using React elements without HTML injection.
 */
function renderInlineText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/**
 * Renders structured coaching responses cleanly (paragraphs, bullet lists, numbered lists).
 */
function FormattedAtlasContent({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: Array<
    | { type: 'heading'; text: string }
    | { type: 'paragraph'; text: string }
    | { type: 'ul'; items: string[] }
    | { type: 'ol'; items: string[] }
  > = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ type: 'heading', text: headingMatch[1].replace(/\*\*/g, '') });
      continue;
    }

    const bulletMatch = line.match(/^(?:[-•*]|\u2022)\s+(.+)$/);
    const numberedMatch = line.match(/^\d+[.)]\s+(.+)$/);

    if (bulletMatch) {
      const last = blocks[blocks.length - 1];
      if (last?.type === 'ul') {
        last.items.push(bulletMatch[1].trim());
      } else {
        blocks.push({ type: 'ul', items: [bulletMatch[1].trim()] });
      }
      continue;
    }

    if (numberedMatch) {
      const last = blocks[blocks.length - 1];
      if (last?.type === 'ol') {
        last.items.push(numberedMatch[1].trim());
      } else {
        blocks.push({ type: 'ol', items: [numberedMatch[1].trim()] });
      }
      continue;
    }

    blocks.push({ type: 'paragraph', text: line });
  }

  return (
    <div className="space-y-2.5 text-[14px] leading-[1.6] break-words">
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <h4
              key={idx}
              className="pt-1 text-[13px] font-bold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {block.text}
            </h4>
          );
        }
        if (block.type === 'ul') {
          return (
            <ul key={idx} className="space-y-1.5 pl-4">
              {block.items.map((item, j) => (
                <li key={j} className="relative pl-1.5">
                  <span
                    aria-hidden="true"
                    className="absolute -left-3.5 top-[0.58em] h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                  {renderInlineText(item)}
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === 'ol') {
          return (
            <ol key={idx} className="space-y-1.5 pl-5 list-decimal">
              {block.items.map((item, j) => (
                <li key={j} className="pl-0.5">
                  {renderInlineText(item)}
                </li>
              ))}
            </ol>
          );
        }
        return <p key={idx}>{renderInlineText(block.text)}</p>;
      })}
    </div>
  );
}

function ProgressRing({
  completed,
  total,
  size = 64,
  strokeWidth = 6,
}: {
  completed: number;
  total: number;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = total > 0 ? Math.min(1, completed / total) : 0;
  const dashOffset = circumference * (1 - ratio);

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={`${completed} of ${total} habits completed today`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span
          className="text-sm font-bold tabular-nums"
          style={{ color: 'var(--text-primary)' }}
        >
          {completed}/{total}
        </span>
      </div>
    </div>
  );
}

function HabitCard({
  habit,
  completed,
  onToggle,
}: {
  habit: Habit;
  completed: boolean;
  onToggle: (id: string) => void;
}) {
  const xp = XP_CONFIG.habits[habit.difficulty];

  return (
    <motion.button
      type="button"
      layout
      whileTap={{ scale: 0.985 }}
      onClick={() => onToggle(habit.id)}
      aria-pressed={completed}
      className="flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors"
      style={{
        backgroundColor: completed ? 'var(--accent-soft)' : 'var(--surface-subtle)',
        borderColor: completed ? 'var(--accent)' : 'var(--border-subtle)',
      }}
    >
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors"
        style={{
          backgroundColor: completed ? 'var(--accent)' : 'transparent',
          borderColor: completed ? 'var(--accent)' : 'var(--border-subtle)',
          color: completed ? 'var(--accent-text)' : 'transparent',
        }}
      >
        <Check className="h-3.5 w-3.5 stroke-[2.8]" />
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-[13px] font-semibold leading-snug ${
            completed ? 'line-through opacity-75' : ''
          }`}
          style={{ color: 'var(--text-primary)' }}
        >
          {habit.title}
        </p>
        <p
          className="truncate text-[11px] leading-snug"
          style={{ color: 'var(--text-secondary)' }}
        >
          {habit.trigger}
        </p>
      </div>
      <span
        className="shrink-0 text-[11px] font-semibold tabular-nums"
        style={{ color: completed ? 'var(--accent-muted)' : 'var(--text-secondary)' }}
      >
        +{xp} XP
      </span>
    </motion.button>
  );
}

export function AtlasScreen() {
  const profile = useBraceStore((s) => s.profile);
  const habits = useBraceStore((s) => s.habits);
  const chatMessages = useBraceStore((s) => s.chatMessages);
  const atlasTyping = useBraceStore((s) => s.atlasTyping);
  const settings = useBraceStore((s) => s.settings);
  const sendAtlasMessage = useBraceStore((s) => s.sendAtlasMessage);
  const retryAtlasMessage = useBraceStore((s) => s.retryAtlasMessage);
  const toggleHabitToday = useBraceStore((s) => s.toggleHabitToday);

  const [input, setInput] = useState('');
  const [mobileHabitsOpen, setMobileHabitsOpen] = useState(false);

  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const todayKey = toLocalDateKey();
  const activeHabits = useMemo(() => habits.filter((h) => h.accepted), [habits]);
  const completedCount = useMemo(
    () => activeHabits.filter((h) => h.completedDates.includes(todayKey)).length,
    [activeHabits, todayKey]
  );
  const firstName = profile.name?.trim().split(/\s+/)[0] || 'there';
  const goalSummary = profile.customGoalText?.trim() || formatGoalLabel(profile.goal);
  const levelSummary = formatExperienceLabel(profile.experience);
  const injuryNote =
    profile.injuriesOrLimits && profile.injuriesOrLimits.toLowerCase() !== 'none'
      ? profile.injuriesOrLimits
      : null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, [chatMessages, atlasTyping]);

  const handleSend = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || atlasTyping) return;
    setInput('');
    await sendAtlasMessage(trimmed);
    inputRef.current?.focus();
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-5">
      {/* Main Chat Panel */}
      <section
        aria-label="Atlas coaching conversation"
        className="flex min-h-[420px] flex-col overflow-hidden rounded-[24px] border h-[calc(100dvh-164px)] md:h-[calc(100dvh-144px)]"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Header with Atlas Avatar & Greeting */}
        <header
          className="flex items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-6 sm:py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <AtlasAvatar size={42} />
            <div className="min-w-0">
              <h1
                className="truncate text-lg font-bold tracking-tight sm:text-[19px]"
                style={{ color: 'var(--text-primary)' }}
              >
                {getGreetingPrefix()}, {firstName}
              </h1>
              <p
                className="truncate text-xs"
                style={{ color: 'var(--text-secondary)' }}
              >
                Atlas · {settings.atlasPersonality} coach
              </p>
            </div>
          </div>

          <span
            className="hidden shrink-0 text-xs tabular-nums sm:inline"
            style={{ color: 'var(--text-secondary)' }}
          >
            {chatMessages.length} {chatMessages.length === 1 ? 'message' : 'messages'}
          </span>
        </header>

        {/* Mobile Compact Today's Habits Drawer */}
        <div
          className="border-b lg:hidden"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--surface-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setMobileHabitsOpen((prev) => !prev)}
            aria-expanded={mobileHabitsOpen}
            className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left"
          >
            <div className="flex min-w-0 items-center gap-3">
              <ProgressRing completed={completedCount} total={activeHabits.length} size={40} strokeWidth={4.5} />
              <div className="min-w-0">
                <p
                  className="text-xs font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Today&apos;s Habits
                </p>
                <p
                  className="truncate text-[11px]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {activeHabits.length === 0
                    ? 'No habits set for today'
                    : completedCount === activeHabits.length
                      ? 'All done for today'
                      : `${activeHabits.length - completedCount} left to complete`}
                </p>
              </div>
            </div>
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              style={{ color: 'var(--text-secondary)' }}
            >
              {mobileHabitsOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </span>
          </button>

          <AnimatePresence initial={false}>
            {mobileHabitsOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="space-y-2 px-4 pb-3">
                  {activeHabits.length === 0 ? (
                    <p
                      className="rounded-xl border px-3 py-2.5 text-xs"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Add daily habits from Home to track them here.
                    </p>
                  ) : (
                    activeHabits.map((habit) => (
                      <HabitCard
                        key={habit.id}
                        habit={habit}
                        completed={habit.completedDates.includes(todayKey)}
                        onToggle={toggleHabitToday}
                      />
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Conversation Stream */}
        <div
          ref={scrollAreaRef}
          className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 space-y-4"
        >
          {chatMessages.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto flex max-w-lg flex-col items-center py-6 text-center sm:py-10"
            >
              <AtlasAvatar size={64} />
              <h2
                className="mt-4 text-xl font-bold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                I&apos;m Atlas. What are we working on?
              </h2>
              <p
                className="mt-1.5 text-sm leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                Ask anything about your training, exercise form, recovery, or habits. I&apos;ll tailor answers to your {levelSummary.toLowerCase()} plan.
              </p>

              <div className="mt-6 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={atlasTyping}
                    onClick={() => handleSend(q)}
                    className="min-h-[44px] rounded-2xl border px-3.5 py-2.5 text-left text-[13px] font-medium leading-snug transition-colors hover:opacity-90 disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--surface-subtle)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            <AnimatePresence initial={false}>
              {chatMessages.map((msg) => {
                const isUser = msg.role === 'user';
                const isFailed = msg.status === 'failed';
                const timeLabel = formatTimeLabel(msg.timestamp);

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                    className={`flex items-start gap-2.5 ${
                      isUser ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {!isUser && (
                      <div className="mt-0.5 shrink-0">
                        <AtlasAvatar size={28} />
                      </div>
                    )}

                    <div
                      className={`flex max-w-[85%] flex-col sm:max-w-[76%] ${
                        isUser ? 'items-end' : 'items-start'
                      }`}
                    >
                      {isFailed ? (
                        <div
                          role="alert"
                          className="rounded-2xl rounded-bl-md border px-4 py-3 text-[13px] leading-relaxed"
                          style={{
                            backgroundColor: 'rgba(220, 38, 38, 0.08)',
                            borderColor: 'rgba(220, 38, 38, 0.32)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <div className="flex items-start gap-2">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                            <span>{msg.content}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => retryAtlasMessage(msg.id)}
                            disabled={atlasTyping}
                            className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--card)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                            Retry
                          </button>
                        </div>
                      ) : isUser ? (
                        <div
                          className="rounded-[20px] rounded-br-md px-4 py-2.5 text-[14px] font-medium leading-[1.55] whitespace-pre-wrap break-words"
                          style={{
                            backgroundColor: 'var(--text-primary)',
                            color: 'var(--canvas)',
                          }}
                        >
                          {msg.content}
                        </div>
                      ) : (
                        <div
                          className="rounded-[20px] rounded-bl-md border px-4 py-3"
                          style={{
                            backgroundColor: 'var(--surface-subtle)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <FormattedAtlasContent content={msg.content} />
                          {msg.status === 'streaming' && (
                            <span
                              aria-hidden="true"
                              className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-xs align-middle"
                              style={{ backgroundColor: 'var(--accent)' }}
                            />
                          )}
                        </div>
                      )}

                      {timeLabel && !isFailed && msg.status !== 'streaming' && (
                        <span
                          className="mt-1 px-1 text-[10px] tabular-nums"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {timeLabel}
                        </span>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}

          {/* Typing Indicator */}
          <AnimatePresence>
            {atlasTyping && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.2 }}
                className="flex items-end gap-2.5"
                aria-live="polite"
                aria-label="Atlas is typing"
              >
                <AtlasAvatar size={28} />
                <div
                  className="flex items-center gap-2 rounded-[20px] rounded-bl-md border px-4 py-3"
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-1">
                    {[0, 1, 2].map((dot) => (
                      <motion.span
                        key={dot}
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: 'var(--accent)' }}
                        animate={{ opacity: [0.35, 1, 0.35], y: [0, -3, 0] }}
                        transition={{
                          duration: 0.9,
                          repeat: Infinity,
                          delay: dot * 0.16,
                          ease: 'easeInOut',
                        }}
                      />
                    ))}
                  </div>
                  <span
                    className="text-xs font-medium"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Atlas is thinking
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div ref={bottomRef} />
        </div>

        {/* Suggested Questions Row (visible once chat started) */}
        {chatMessages.length > 0 && (
          <div
            className="flex items-center gap-2 overflow-x-auto border-t px-4 py-2.5 sm:px-6 lg:flex-wrap lg:overflow-visible"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {SUGGESTED_QUESTIONS.slice(0, 4).map((q) => (
              <button
                key={q}
                type="button"
                disabled={atlasTyping}
                onClick={() => handleSend(q)}
                className="min-h-[34px] shrink-0 whitespace-nowrap rounded-xl border px-3 text-xs font-medium transition-colors hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="flex items-center gap-2.5 border-t p-3.5 sm:px-5 sm:py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={atlasTyping}
            placeholder="Ask Atlas a question..."
            aria-label="Message Atlas"
            className="min-h-[46px] flex-1 rounded-2xl border px-4 text-sm focus:outline-none disabled:opacity-60"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.94 }}
            disabled={atlasTyping || input.trim().length === 0}
            aria-label="Send message"
            className="flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-2xl transition-opacity hover:opacity-90 disabled:opacity-35"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
            }}
          >
            <Send className="h-4 w-4" />
          </motion.button>
        </form>
      </section>

      {/* Desktop Right Rail: Today's Habits Progress Ring & Cards + Context */}
      <aside className="hidden lg:flex lg:flex-col lg:gap-4">
        <div
          className="rounded-[24px] border p-5"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2
                className="text-base font-bold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                Today&apos;s Habits
              </h2>
              <p
                className="mt-0.5 text-xs"
                style={{ color: 'var(--text-secondary)' }}
              >
                {activeHabits.length === 0
                  ? 'No active habits'
                  : completedCount === activeHabits.length
                    ? 'Every habit completed'
                    : `${activeHabits.length - completedCount} remaining today`}
              </p>
            </div>
            <ProgressRing
              completed={completedCount}
              total={activeHabits.length}
              size={64}
              strokeWidth={6}
            />
          </div>

          <div className="mt-4 space-y-2">
            {activeHabits.length === 0 ? (
              <p
                className="rounded-2xl border px-3.5 py-3 text-xs leading-relaxed"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                Set your daily habits on Home and check them off right here.
              </p>
            ) : (
              activeHabits.map((habit) => (
                <HabitCard
                  key={habit.id}
                  habit={habit}
                  completed={habit.completedDates.includes(todayKey)}
                  onToggle={toggleHabitToday}
                />
              ))
            )}
          </div>
        </div>

        <div
          className="rounded-[24px] border p-5"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <h3
            className="text-sm font-bold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Atlas Context
          </h3>
          <dl className="mt-3 space-y-2.5 text-xs">
            <div>
              <dt style={{ color: 'var(--text-secondary)' }}>Goal</dt>
              <dd
                className="mt-0.5 font-medium"
                style={{ color: 'var(--text-primary)' }}
              >
                {goalSummary}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt style={{ color: 'var(--text-secondary)' }}>Level</dt>
              <dd
                className="font-medium"
                style={{ color: 'var(--text-primary)' }}
              >
                {levelSummary}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt style={{ color: 'var(--text-secondary)' }}>Schedule</dt>
              <dd
                className="font-medium tabular-nums"
                style={{ color: 'var(--text-primary)' }}
              >
                {profile.daysPerWeek} days / wk
              </dd>
            </div>
            {injuryNote && (
              <div>
                <dt style={{ color: 'var(--text-secondary)' }}>Notes &amp; limits</dt>
                <dd
                  className="mt-0.5 font-medium"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {injuryNote}
                </dd>
              </div>
            )}
          </dl>
          <p
            className="mt-4 border-t pt-3 text-[11px] leading-relaxed"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            Atlas is a fitness coach, not a doctor. For pain or medical concerns, check with a healthcare professional.
          </p>
        </div>
      </aside>
    </div>
  );
}
