import React from 'react';
import { useLanguage } from '../context/LanguageContext';

interface LanguageSwitcherProps {
  variant?: 'light' | 'dark';
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ variant = 'light' }) => {
  const { lang, setLang } = useLanguage();

  const containerClass =
    variant === 'dark'
      ? 'inline-flex items-center p-0.5 rounded-lg bg-slate-800 border border-slate-700 shrink-0'
      : 'inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200 shrink-0';

  const getBtnClass = (active: boolean) => {
    if (variant === 'dark') {
      return active
        ? 'px-2.5 py-1 text-xs font-semibold rounded-md bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0'
        : 'px-2.5 py-1 text-xs font-medium rounded-md text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0';
    }
    return active
      ? 'px-2.5 py-1 text-xs font-semibold rounded-md bg-white text-slate-900 shadow-xs transition-colors whitespace-nowrap shrink-0'
      : 'px-2.5 py-1 text-xs font-medium rounded-md text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0';
  };

  return (
    <div
      role="group"
      aria-label="Language selector"
      className={containerClass}
    >
      <button
        type="button"
        onClick={() => setLang('tr')}
        aria-pressed={lang === 'tr'}
        className={getBtnClass(lang === 'tr')}
      >
        TR
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={getBtnClass(lang === 'en')}
      >
        EN
      </button>
    </div>
  );
};
