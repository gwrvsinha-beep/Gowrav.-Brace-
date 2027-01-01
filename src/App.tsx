import { useEffect } from 'react';
import { AppShell } from './components/layout/AppShell';
import { LevelUpModal } from './components/levels/LevelUpModal';
import { AtlasScreen } from './components/screens/AtlasScreen';
import { HabitsScreen } from './components/screens/HabitsScreen';
import { HomeScreen } from './components/screens/HomeScreen';
import { LevelsScreen } from './components/screens/LevelsScreen';
import { OnboardingScreen } from './components/screens/OnboardingScreen';
import { ProfileScreen } from './components/screens/ProfileScreen';
import { ProgressScreen } from './components/screens/ProgressScreen';
import { SplitDetailView } from './components/screens/SplitDetailView';
import { WorkoutSessionScreen } from './components/screens/WorkoutSessionScreen';
import { WorkoutSplitsScreen } from './components/screens/WorkoutSplitsScreen';
import { FloatingXpToast } from './components/ui/FloatingXpToast';
import { preloadSounds } from './services/soundService';
import { useBraceStore } from './store/useBraceStore';

export default function App() {
  const onboardingCompleted = useBraceStore((s) => s.profile.onboardingCompleted);
  const activeTab = useBraceStore((s) => s.activeTab);
  const subView = useBraceStore((s) => s.subView);
  const selectedSplitId = useBraceStore((s) => s.selectedSplitId);
  const theme = useBraceStore((s) => s.theme);
  const checkAndRotateDailyHabits = useBraceStore(
    (s) => s.checkAndRotateDailyHabits
  );

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.classList.toggle('dark', theme === 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'light' ? '#F4F5F3' : '#0B0B0B');
    }
  }, [theme]);

  useEffect(() => {
    preloadSounds();
  }, []);

  useEffect(() => {
    if (onboardingCompleted) {
      checkAndRotateDailyHabits(false);
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && useBraceStore.getState().profile.onboardingCompleted) {
        useBraceStore.getState().checkAndRotateDailyHabits(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [onboardingCompleted, checkAndRotateDailyHabits]);

  const renderMainContent = () => {
    if (subView === 'habits') return <HabitsScreen />;
    if (subView === 'levels') return <LevelsScreen />;
    if (subView === 'split_detail' && selectedSplitId) {
      return <SplitDetailView itemId={selectedSplitId} />;
    }
    if (subView === 'workout_session') {
      return <WorkoutSessionScreen />;
    }

    switch (activeTab) {
      case 'home':
        return <HomeScreen />;
      case 'workouts':
        return <WorkoutSplitsScreen />;
      case 'atlas':
        return <AtlasScreen />;
      case 'progress':
        return <ProgressScreen />;
      case 'profile':
        return <ProfileScreen />;
      default:
        return <HomeScreen />;
    }
  };

  return (
    <>
      <FloatingXpToast />
      <LevelUpModal />

      {!onboardingCompleted ? (
        <OnboardingScreen />
      ) : (
        <AppShell>{renderMainContent()}</AppShell>
      )}
    </>
  );
}
