import React from 'react';
import { useI18n } from '../../lib/i18n.tsx';

export const PublicHeader: React.FC<{
  onSignIn: () => void;
  onExplore: () => void;
  isSignedIn: boolean;
}> = ({ onSignIn, onExplore, isSignedIn }) => {
  const { t } = useI18n();

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#D5DFEA]">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand wordmark */}
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-[#193653] whitespace-nowrap shrink-0"
        >
          Ishara Hub
        </a>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4C627A]" aria-label="Primary">
          <a href="#learning" className="hover:text-[#193653] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
            {t('Learning', 'التعلم')}
          </a>
          <a href="#dictionary" className="hover:text-[#193653] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
            {t('Dictionary', 'القاموس')}
          </a>
          <a href="#communication" className="hover:text-[#193653] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
            {t('Communication', 'التواصل')}
          </a>
          <a href="#support" className="hover:text-[#193653] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
            {t('Support', 'الدعم')}
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={isSignedIn ? onExplore : onSignIn}
            className="rounded-lg bg-[#218C83] px-4 py-2 text-sm font-semibold text-white hover:bg-[#196f68] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSignedIn ? t('Open Dashboard', 'لوحة التحكم') : t('Sign In', 'تسجيل الدخول')}
          </button>
        </div>
      </div>
    </header>
  );
};
