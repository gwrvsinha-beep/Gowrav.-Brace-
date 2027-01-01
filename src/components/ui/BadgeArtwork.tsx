import { Lock } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  getPerimeterBoltPositions,
  getRankEffectProfile,
} from '../../config/rankEffects';
import type { LevelDefinition } from '../../types';

interface BadgeArtworkProps {
  level: LevelDefinition;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  locked?: boolean;
  className?: string;
  /** Enables 360° horizontal drag/swipe & tap-to-spin interaction */
  interactive?: boolean;
  /** Automatically performs a dramatic 360° spin when mounted (e.g. rank achieved) */
  autoSpinOnMount?: boolean;
  /** Increment to trigger a smooth +360° spin imperatively */
  spinTrigger?: number;
  /** Duration for automated 360° spins in ms */
  spinDurationMs?: number;
  /** Control smoky aura visibility (defaults to true on md/lg/xl) */
  showSmoke?: boolean;
  /** Optional callback fired whenever user rotates the badge */
  onAngleChange?: (angleDeg: number) => void;
}

const SIZE_CLASSES: Record<NonNullable<BadgeArtworkProps['size']>, string> = {
  xs: 'w-9 h-9',
  sm: 'w-12 h-12',
  md: 'w-20 h-20',
  lg: 'w-32 h-32',
  xl: 'w-44 h-44',
};

const BOLT_SIZE_CLASSES: Record<NonNullable<BadgeArtworkProps['size']>, string> = {
  xs: 'w-1 h-1',
  sm: 'w-1.5 h-1.5',
  md: 'w-2 h-2',
  lg: 'w-2.5 h-2.5',
  xl: 'w-3.5 h-3.5',
};

const THICKNESS_SLICES = [-5, -3, -1, 1, 3, 5];

export function BadgeArtwork({
  level,
  size = 'md',
  locked = false,
  className = '',
  interactive = false,
  autoSpinOnMount = false,
  spinTrigger = 0,
  spinDurationMs = 1350,
  showSmoke,
  onAngleChange,
}: BadgeArtworkProps) {
  const [imgError, setImgError] = useState(false);
  const [angle, setAngle] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isAutoSpinning, setIsAutoSpinning] = useState(false);

  const dragState = useRef<{
    pointerId: number;
    startX: number;
    startAngle: number;
    moved: boolean;
  } | null>(null);
  const prevSpinTrigger = useRef(spinTrigger);
  const spinTimerRef = useRef<number | null>(null);

  const fx = useMemo(() => getRankEffectProfile(level.id), [level.id]);
  const bolts = useMemo(() => getPerimeterBoltPositions(fx.boltCount, 41), [fx.boltCount]);
  const isLarge = size === 'lg' || size === 'xl';
  const isMediumUp = size === 'md' || isLarge;
  const renderSmoke = showSmoke ?? isMediumUp;

  const triggerSpin360 = useCallback(() => {
    setIsAutoSpinning(true);
    setAngle((prev) => {
      const next = prev + 360;
      onAngleChange?.(next);
      return next;
    });
    if (spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current);
    }
    spinTimerRef.current = window.setTimeout(() => {
      setIsAutoSpinning(false);
    }, spinDurationMs + 80);
  }, [onAngleChange, spinDurationMs]);

  useEffect(() => {
    if (!autoSpinOnMount) return;
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        triggerSpin360();
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [autoSpinOnMount, level.id, triggerSpin360]);

  useEffect(() => {
    if (spinTrigger !== prevSpinTrigger.current) {
      prevSpinTrigger.current = spinTrigger;
      triggerSpin360();
    }
  }, [spinTrigger, triggerSpin360]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
      }
    };
  }, []);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current);
      spinTimerRef.current = null;
    }
    setIsAutoSpinning(false);
    setIsDragging(true);
    dragState.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startAngle: angle,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic event capture errors
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragState.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > 5) {
      drag.moved = true;
    }
    const nextAngle = drag.startAngle + dx * 1.15;
    setAngle(nextAngle);
    onAngleChange?.(nextAngle);
  };

  const handlePointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragState.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const wasTap = !drag.moved;
    dragState.current = null;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if not captured
    }
    if (wasTap && interactive) {
      triggerSpin360();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setIsAutoSpinning(false);
      setAngle((prev) => {
        const next = prev + 45;
        onAngleChange?.(next);
        return next;
      });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setIsAutoSpinning(false);
      setAngle((prev) => {
        const next = prev - 45;
        onAngleChange?.(next);
        return next;
      });
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerSpin360();
    }
  };

  const smokeOpacity = locked ? 0.16 : fx.intensity;
  const smokePrimary = locked ? 'rgba(130, 134, 140, 0.45)' : fx.primary;
  const smokeSecondary = locked ? 'rgba(84, 88, 94, 0.4)' : fx.secondary;
  const smokeAccent = locked ? 'rgba(160, 166, 174, 0.3)' : fx.accent;
  const boltSize = BOLT_SIZE_CLASSES[size];

  const renderBolts = (prefix: string) =>
    bolts.map((bolt, idx) => (
      <span
        key={`${prefix}_${idx}`}
        aria-hidden="true"
        className={`brace-metal-bolt absolute rounded-full -translate-x-1/2 -translate-y-1/2 flex items-center justify-center ${boltSize}`}
        style={{
          left: `${bolt.x}%`,
          top: `${bolt.y}%`,
        }}
      >
        {isMediumUp && (
          <span
            className="block w-[65%] h-[1px] bg-black/65"
            style={{ transform: `rotate(${idx * 37 + 18}deg)` }}
          />
        )}
      </span>
    ));

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_CLASSES[size]} ${
        interactive ? 'cursor-grab active:cursor-grabbing touch-pan-y focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F8F77] rounded-full' : ''
      } ${className}`}
      style={{ perspective: isLarge ? '1000px' : '700px' }}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `${level.name} rank emblem. Drag or tap to rotate 360 degrees.` : undefined}
      data-angle={Math.round(angle)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
    >
      {/* Rank-matched smoky aura drifting around the emblem */}
      {renderSmoke && (
        <div
          aria-hidden="true"
          data-smoke-rank={level.id}
          className="pointer-events-none absolute -inset-[36%] rounded-full overflow-visible"
          style={{ opacity: smokeOpacity }}
        >
          {/* Ambient glow base */}
          <div
            className="absolute inset-[14%] rounded-full"
            style={{
              background: `radial-gradient(circle, ${smokePrimary} 0%, ${smokeSecondary} 42%, transparent 74%)`,
              filter: isLarge ? 'blur(20px)' : 'blur(12px)',
            }}
          />

          {/* Rising smoke plume A */}
          <div
            className="absolute inset-[6%] rounded-full"
            style={{
              background: `radial-gradient(ellipse at 32% 68%, ${smokePrimary} 0%, ${smokeSecondary} 38%, transparent 68%)`,
              filter: isLarge ? 'blur(16px)' : 'blur(9px)',
              animation: `brace-smoke-drift-a ${fx.durationSec}s ease-in-out infinite`,
            }}
          />

          {/* Counter-drifting smoke plume B */}
          <div
            className="absolute inset-[8%] rounded-full"
            style={{
              background: `radial-gradient(ellipse at 68% 64%, ${smokeAccent} 0%, ${smokePrimary} 36%, transparent 68%)`,
              filter: isLarge ? 'blur(15px)' : 'blur(9px)',
              animation: `brace-smoke-drift-b ${(fx.durationSec * 1.15).toFixed(2)}s ease-in-out infinite`,
            }}
          />

          {/* Swirling crown mist for mid/high ranks */}
          {(level.level >= 2 || isLarge) && (
            <div
              className="absolute inset-[10%] rounded-full"
              style={{
                background: `conic-gradient(from 0deg, transparent 0deg, ${smokePrimary} 65deg, transparent 130deg, ${smokeAccent} 200deg, transparent 275deg, ${smokeSecondary} 320deg, transparent 360deg)`,
                filter: isLarge ? 'blur(14px)' : 'blur(8px)',
                animation: `brace-smoke-swirl ${(fx.durationSec * 1.7).toFixed(2)}s linear infinite`,
              }}
            />
          )}
        </div>
      )}

      {/* 3D Rotatable Medallion */}
      <div
        className="relative w-full h-full"
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateY(${angle}deg)`,
          transition: isDragging
            ? 'none'
            : isAutoSpinning
              ? `transform ${spinDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`
              : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Solid forged-metal thickness layers so side edges never look paper-thin */}
        {isMediumUp &&
          THICKNESS_SLICES.map((z) => (
            <div
              key={z}
              aria-hidden="true"
              className="absolute inset-0 rounded-full border"
              style={{
                transform: `translateZ(${z}px)`,
                backgroundColor: '#1f2328',
                borderColor: z === -5 || z === 5 ? fx.plateBorderTint : '#343a40',
              }}
            />
          ))}

        {/* FRONT FACE: Opaque bolted steel backing + emblem artwork */}
        <div
          className="absolute inset-0 rounded-full flex items-center justify-center brace-metal-wall border"
          style={{
            transform: isMediumUp ? 'translateZ(6px)' : 'translateZ(1px)',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            borderColor: locked ? 'rgba(255,255,255,0.12)' : fx.plateBorderTint,
            boxShadow: locked
              ? undefined
              : `inset 0 2px 6px rgba(255,255,255,0.16), inset 0 -4px 10px rgba(0,0,0,0.75), 0 0 18px ${fx.rimGlow}`,
          }}
        >
          {/* Subtle inner recessed armor seam */}
          <div
            aria-hidden="true"
            className="absolute inset-[13%] rounded-full border border-white/10"
          />

          {/* Perimeter bolts visible behind/around every rank emblem */}
          {renderBolts('front')}

          {/* Emblem artwork */}
          <div
            className="relative w-[84%] h-[84%] flex items-center justify-center"
            style={{ transform: 'translateZ(2px)' }}
          >
            {!imgError ? (
              <img
                src={level.badgePath}
                alt={`${level.name} rank emblem`}
                draggable={false}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className={`w-full h-full object-contain pointer-events-none ${
                  locked
                    ? 'brightness-0 invert-[0.3] opacity-55 grayscale'
                    : 'drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]'
                }`}
              />
            ) : (
              <div
                className={`w-full h-full rounded-full flex items-center justify-center border border-white/10 bg-[#242321] text-xs font-bold ${
                  locked ? 'text-[#8A8886]' : 'text-white'
                }`}
              >
                L{level.level}
              </div>
            )}
          </div>

          {locked && (
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center rounded-full bg-black/25"
            >
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#0B0B0B]/88 border border-white/20 flex items-center justify-center text-white/90 keep-white">
                <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
          )}
        </div>

        {/* BACK FACE: Solid opaque metal wall with bolts (never see-through while rotating) */}
        <div
          aria-hidden="true"
          data-metal-back={level.id}
          className="absolute inset-0 rounded-full brace-metal-wall border flex flex-col items-center justify-center overflow-hidden"
          style={{
            transform: `rotateY(180deg) translateZ(${isMediumUp ? 6 : 1}px)`,
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            borderColor: locked ? 'rgba(255,255,255,0.16)' : fx.plateBorderTint,
          }}
        >
          {/* Horizontal bolted steel wall panel seams */}
          <div className="absolute inset-x-0 top-[30%] h-px bg-black/55 shadow-[0_1px_0_rgba(255,255,255,0.09)]" />
          <div className="absolute inset-x-0 bottom-[30%] h-px bg-black/55 shadow-[0_1px_0_rgba(255,255,255,0.09)]" />
          <div className="absolute inset-[13%] rounded-full border border-white/12 shadow-[inset_0_2px_6px_rgba(0,0,0,0.6)]" />

          {/* Diagonal sheen across solid iron plate */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(125deg, transparent 22%, rgba(255,255,255,0.1) 42%, transparent 56%)',
            }}
          />

          {/* 8 perimeter 3D metallic bolts */}
          {renderBolts('back')}

          {/* Center engraved armored seal */}
          <div className="relative flex flex-col items-center justify-center text-center px-2">
            <span
              className={`font-black tracking-tight text-white/90 keep-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] ${
                size === 'xl'
                  ? 'text-2xl'
                  : size === 'lg'
                    ? 'text-lg'
                    : size === 'md'
                      ? 'text-xs'
                      : 'text-[9px]'
              }`}
            >
              L{level.level}
            </span>
            {isMediumUp && (
              <span
                className={`font-bold uppercase tracking-[0.14em] text-white/70 keep-white mt-0.5 ${
                  size === 'xl' ? 'text-[9px]' : 'text-[7px]'
                }`}
              >
                {level.name}
              </span>
            )}
            {isLarge && (
              <span
                className="font-mono text-[7px] uppercase tracking-[0.16em] text-white/45 keep-white mt-1.5 px-2 py-0.5 rounded-full bg-black/35 border border-white/10"
              >
                {fx.metalStamp}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
