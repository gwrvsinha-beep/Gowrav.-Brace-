import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { useBraceStore } from '../../store/useBraceStore';

export function FloatingXpToast() {
  const queue = useBraceStore((s) => s.floatingXpQueue);
  const dismiss = useBraceStore((s) => s.dismissFloatingXp);

  useEffect(() => {
    if (queue.length === 0) return;
    const timers = queue.map((item) =>
      window.setTimeout(() => {
        dismiss(item.id);
      }, 500)
    );
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [queue, dismiss]);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-1.5"
    >
      <AnimatePresence>
        {queue.slice(0, 3).map((item) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="px-3.5 py-1.5 rounded-full bg-[#1C1B1A] border border-[#3F8F77]/60 text-white shadow-lg flex items-center justify-center"
          >
            <span className="text-sm font-bold text-[#3F8F77] tabular-nums leading-none">
              +{item.amount} XP
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
