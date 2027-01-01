import { BarChart3, Dumbbell, Home, MessageSquare, User } from 'lucide-react';
import type { ReactNode } from 'react';
import { useBraceStore } from '../../store/useBraceStore';
import type { MainTab } from '../../types';
import { ThemeSwitch } from '../ui/ThemeSwitch';

const TABS: Array<{ id: MainTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'workouts', label: 'Workouts', icon: Dumbbell },
  { id: 'atlas', label: 'Atlas', icon: MessageSquare },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: User },
];

export function AppShell({ children }: { children: ReactNode }) {
  const activeTab = useBraceStore((s) => s.activeTab);
  const subView = useBraceStore((s) => s.subView);
  const setTab = useBraceStore((s) => s.setTab);
  const openSubView = useBraceStore((s) => s.openSubView);

  return (
    <div
      className="min-h-screen flex flex-col transition-colors duration-200"
      style={{ backgroundColor: 'var(--canvas)', color: 'var(--text-primary)' }}
    >
      {/* Mobile Top Bar with top-right theme switch */}
      <header
        className="md:hidden sticky top-0 z-30 backdrop-blur-md border-b pt-safe transition-colors duration-200"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--canvas) 92%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="px-4 h-12 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setTab('home')}
            className="text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0"
            style={{ color: 'var(--text-primary)' }}
          >
            Brace
          </button>
          <ThemeSwitch />
        </div>
      </header>

      {/* Desktop Top Navigation */}
      <header
        className="hidden md:block sticky top-0 z-30 backdrop-blur-md border-b transition-colors duration-200"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--canvas) 90%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setTab('home')}
            className="text-xl font-extrabold tracking-tight whitespace-nowrap shrink-0"
            style={{ color: 'var(--text-primary)' }}
          >
            Brace
          </button>

          <nav aria-label="Primary navigation" className="flex items-center gap-6">
            {TABS.map((tab) => {
              const active =
                activeTab === tab.id &&
                (subView === 'none' ||
                  (tab.id === 'workouts' && (subView === 'split_detail' || subView === 'workout_session')));
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTab(tab.id)}
                  className="min-h-[40px] px-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2"
                  style={{
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    borderColor: active ? 'var(--accent)' : 'transparent',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeSwitch />
            <button
              type="button"
              onClick={() => openSubView('habits')}
              className="min-h-[40px] px-4 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              Habits
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 md:pt-8 pb-24 md:pb-12">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Bottom tab navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-md border-t pb-safe transition-colors duration-200"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--canvas) 95%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              activeTab === tab.id &&
              (subView === 'none' ||
                (tab.id === 'workouts' && (subView === 'split_detail' || subView === 'workout_session')));
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className="h-full flex flex-col items-center justify-center gap-1 transition-colors"
                style={{
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                <Icon
                  className="w-5 h-5"
                  style={{ color: active ? 'var(--accent)' : 'var(--text-secondary)' }}
                />
                <span className="text-[10px] font-semibold tracking-tight leading-none">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
