import { ArrowLeft, RotateCw } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { LEVELS } from '../../config/xp.config';
import { useBraceStore } from '../../store/useBraceStore';
import { getLevelProgress, sumXpEvents } from '../../utils/xp';
import { BadgeArtwork } from '../ui/BadgeArtwork';

export function LevelsScreen() {
  const xpEvents = useBraceStore((s) => s.xpEvents);
  const closeSubView = useBraceStore((s) => s.closeSubView);
  const [heroSpinTrigger, setHeroSpinTrigger] = useState(0);

  const totalXp = sumXpEvents(xpEvents);
  const progress = getLevelProgress(totalXp);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={closeSubView}
          aria-label="Back"
          className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#1C1B1A] hover:bg-[#262523] flex items-center justify-center text-white transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
            Ranks &amp; Levels
          </h1>
          <p className="text-xs text-[#8A8886]">
            Drag any emblem to rotate 360° · XP and earned ranks are permanent
          </p>
        </div>
      </div>

      {/* Centered Current Rank Card */}
      <section className="rounded-[24px] bg-[#1C1B1A] p-8 flex flex-col items-center text-center overflow-hidden">
        <motion.div
          initial={{ scale: 0.92, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="py-4"
        >
          <BadgeArtwork
            level={progress.currentLevel}
            size="xl"
            interactive
            autoSpinOnMount
            spinTrigger={heroSpinTrigger}
            spinDurationMs={1350}
            showSmoke
          />
        </motion.div>

        <button
          type="button"
          onClick={() => setHeroSpinTrigger((n) => n + 1)}
          className="mt-2 min-h-[34px] px-3.5 rounded-full bg-[#0B0B0B] hover:bg-[#262523] border border-white/10 text-[11px] font-semibold text-[#8A8886] hover:text-white inline-flex items-center gap-1.5 transition-colors"
        >
          <RotateCw className="w-3 h-3 text-[#3F8F77]" />
          Spin 360° · Drag to inspect
        </button>

        <p className="text-xs font-medium text-[#8A8886] mt-4">
          Level {progress.currentLevel.level}
        </p>
        <h2 className="text-3xl font-bold text-white tracking-tight mt-1">
          {progress.currentLevel.name}
        </h2>
        <p className="text-sm text-[#8A8886] mt-1 max-w-sm">
          {progress.currentLevel.description}
        </p>

        <div className="w-full max-w-md mt-6">
          <div className="flex items-center justify-between text-xs mb-2 tabular-nums">
            <span className="text-[#8A8886]">
              {progress.isMaxLevel ? 'MAX LEVEL' : `Total XP: ${totalXp.toLocaleString()}`}
            </span>
            <span className="text-white font-semibold">
              {progress.isMaxLevel
                ? 'MAX LEVEL'
                : `${totalXp.toLocaleString()} / ${progress.nextLevel?.minXp.toLocaleString()} XP`}
            </span>
          </div>
          <div className="h-3 w-full rounded-full bg-[#0B0B0B] overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-[#3F8F77]"
              initial={{ width: 0 }}
              animate={{ width: `${Math.round(progress.progressRatio * 100)}%` }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          {!progress.isMaxLevel && progress.nextLevel && (
            <p className="text-xs text-[#8A8886] mt-2 tabular-nums">
              {(progress.nextLevel.minXp - totalXp).toLocaleString()} XP to {progress.nextLevel.name}
            </p>
          )}
        </div>
      </section>

      {/* Horizontal Carousel of All 7 Badges */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">All 7 Emblems</h3>
          <span className="text-xs text-[#8A8886] tabular-nums">
            {progress.currentLevel.level} / {LEVELS.length} unlocked
          </span>
        </div>

        <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory">
          {LEVELS.map((lvl) => {
            const unlocked = totalXp >= lvl.minXp;
            const isCurrent = lvl.level === progress.currentLevel.level;
            return (
              <div
                key={lvl.id}
                className={`snap-start shrink-0 w-48 rounded-[24px] p-5 flex flex-col items-center text-center transition-colors overflow-hidden ${
                  isCurrent
                    ? 'bg-[#262523] border border-[#3F8F77]'
                    : 'bg-[#1C1B1A] border border-transparent'
                }`}
              >
                <div className="py-2">
                  <BadgeArtwork
                    level={lvl}
                    size="md"
                    locked={!unlocked}
                    interactive
                    showSmoke
                  />
                </div>
                <p className="text-xs text-[#8A8886] mt-3 tabular-nums">
                  Level {lvl.level}
                </p>
                <p className="text-base font-bold text-white mt-0.5">{lvl.name}</p>
                <p
                  className={`text-xs mt-1 tabular-nums ${
                    unlocked ? 'text-[#3F8F77] font-semibold' : 'text-[#8A8886]'
                  }`}
                >
                  {unlocked ? 'Unlocked' : `${lvl.minXp.toLocaleString()} XP`}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
