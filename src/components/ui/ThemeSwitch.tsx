import { Moon, Sun } from 'lucide-react';
import { useBraceStore } from '../../store/useBraceStore';

interface ThemeSwitchProps {
  className?: string;
}

/**
 * Sliding dark/light mode on/off switch with Moon (dark) and Sun (light) icons.
 * Dark mode is default (left/off); Light mode slides right with Brace's green accent.
 */
export function ThemeSwitch({ className = '' }: ThemeSwitchProps) {
  const theme = useBraceStore((s) => s.theme);
  const toggleTheme = useBraceStore((s) => s.toggleTheme);
  const isLight = theme === 'light';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
      title={isLight ? 'Light mode (tap for dark)' : 'Dark mode (tap for light)'}
      onClick={toggleTheme}
      className={`relative inline-flex h-[34px] w-[64px] shrink-0 items-center rounded-full border p-[3px] transition-colors duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#39E58C]/70 cursor-pointer ${className}`}
      style={{
        backgroundColor: isLight ? '#16A34A' : '#1C1B1A',
        borderColor: isLight ? '#15803D' : 'rgba(255, 255, 255, 0.16)',
      }}
    >
      {/* Background track icons */}
      <span className="pointer-events-none flex w-full items-center justify-between px-1.5">
        <Moon
          className="h-3.5 w-3.5 transition-opacity duration-300"
          style={{
            color: isLight ? 'rgba(255, 255, 255, 0.72)' : 'transparent',
            opacity: isLight ? 1 : 0,
          }}
        />
        <Sun
          className="h-3.5 w-3.5 transition-opacity duration-300"
          style={{
            color: isLight ? 'transparent' : 'rgba(255, 255, 255, 0.55)',
            opacity: isLight ? 0 : 1,
          }}
        />
      </span>

      {/* Sliding knob with active icon */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-[3px] top-[3px] flex h-[26px] w-[26px] items-center justify-center rounded-full shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: isLight ? 'translateX(30px)' : 'translateX(0px)',
          backgroundColor: isLight ? '#FFFFFF' : '#2C2B29',
        }}
      >
        {isLight ? (
          <Sun className="h-3.5 w-3.5 text-[#16A34A] transition-transform duration-300" />
        ) : (
          <Moon className="h-3.5 w-3.5 text-[#39E58C] transition-transform duration-300" />
        )}
      </span>
    </button>
  );
}
