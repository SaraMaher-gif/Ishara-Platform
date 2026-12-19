import React, { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'en' | 'ar';
export type TextScale = 'normal' | 'large' | 'xlarge';

interface I18nValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  textScale: TextScale;
  setTextScale: (s: TextScale) => void;
  t: (en: string, ar: string) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('ishara_lang') === 'ar' ? 'ar' : 'en'));
  const [textScale, setTextScaleState] = useState<TextScale>(() => {
    const saved = localStorage.getItem('ishara_scale');
    return saved === 'large' || saved === 'xlarge' ? saved : 'normal';
  });

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    localStorage.setItem('ishara_lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('ishara_scale', textScale);
  }, [textScale]);

  const setLang = (l: Lang) => setLangState(l);
  const setTextScale = (s: TextScale) => setTextScaleState(s);
  const t = (en: string, ar: string) => (lang === 'ar' ? ar : en);

  return (
    <I18nContext.Provider value={{ lang, setLang, textScale, setTextScale, t }}>
      <div className={`text-scale-${textScale}`}>{children}</div>
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
