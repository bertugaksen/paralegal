import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleButtonProps {
  /** LandingHub üst orman yeşili bandı gibi koyu sabit zeminler için */
  variant?: 'default' | 'onDark';
  className?: string;
}

export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({
  variant = 'default',
  className = '',
}) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? 'Açık moda geç' : 'Koyu moda geç';

  const variantClasses =
    variant === 'onDark'
      ? 'bg-[#11241F]/80 hover:bg-[#1E3D35] border border-[#F6F4EF]/20 text-[#F6F4EF]'
      : 'bg-[#F6F4EF] hover:bg-[#1D2421] hover:text-white border border-[#1D2421]/30 text-[#1D2421]';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={label}
      aria-label={label}
      data-testid="theme-toggle-btn"
      className={`inline-flex items-center justify-center w-8 h-8 rounded-[6px] transition-colors cursor-pointer shrink-0 ${variantClasses} ${className}`}
    >
      {isDark ? (
        <Sun className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Moon className="w-3.5 h-3.5 shrink-0" />
      )}
    </button>
  );
};
