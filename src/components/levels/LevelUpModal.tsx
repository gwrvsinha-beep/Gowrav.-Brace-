import { AnimatePresence, motion } from 'motion/react';
import { useBraceStore } from '../../store/useBraceStore';
import { BadgeArtwork } from '../ui/BadgeArtwork';

export function LevelUpModal() {
  const pendingLevelUp = useBraceStore((s) => s.pendingLevelUp);
  const dismissLevelUp = useBraceStore((s) => s.dismissLevelUp);

  return (
    <AnimatePresence>
      {pendingLevelUp && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="levelup-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-[#0B0B0B]/95 backdrop-blur-md flex items-center justify-center p-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md rounded-[24px] bg-[#1C1B1A] p-8 flex flex-col items-center text-center"
          >
            <p className="text-xs font-semibold tracking-wider text-[#3F8F77] uppercase">
              Level Up
            </p>

            <div className="relative my-7 flex flex-col items-center justify-center gap-3">
              <motion.div
                initial={{ scale: 0.72, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="py-2"
              >
                <BadgeArtwork
                  level={pendingLevelUp.newLevel}
                  size="xl"
                  interactive
                  autoSpinOnMount
                  spinDurationMs={1400}
                  showSmoke
                />
              </motion.div>
              <p className="text-[11px] font-medium text-[#8A8886]">
                Drag or tap emblem to rotate 360°
              </p>
            </div>

            <h2 id="levelup-title" className="text-3xl font-bold text-white tracking-tight">
              {pendingLevelUp.newLevel.name}
            </h2>
            <p className="text-sm text-[#8A8886] mt-1 tabular-nums">
              Level {pendingLevelUp.newLevel.level} unlocked · {pendingLevelUp.newLevel.minXp.toLocaleString()} XP
            </p>

            {pendingLevelUp.levelsCrossed.length > 1 && (
              <p className="text-xs text-[#3F8F77] mt-2">
                Multi-level jump across {pendingLevelUp.levelsCrossed.map((l) => l.name).join(' -> ')}
              </p>
            )}

            <div className="w-full rounded-2xl bg-[#0B0B0B] p-4 mt-6 text-left">
              <p className="text-xs font-medium text-[#8A8886] mb-1">Atlas</p>
              <p className="text-sm text-white leading-relaxed">
                {pendingLevelUp.atlasMessage}
              </p>
            </div>

            <button
              type="button"
              onClick={dismissLevelUp}
              className="w-full mt-6 min-h-[48px] rounded-2xl bg-[#3F8F77] hover:bg-[#367c67] text-white text-sm font-semibold transition-colors"
            >
              Continue
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
