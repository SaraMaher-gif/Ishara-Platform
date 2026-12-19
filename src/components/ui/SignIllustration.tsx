import React from 'react';

const GESTURE_PATHS: Record<string, { label: string; ar: string; motion: string; hand: string }> = {
  wave: {
    label: 'Salam / Open Palm',
    ar: 'كف مفتوحة',
    motion: 'Sweep gently outward from forehead',
    hand: 'M62 104c-8-14-14-34-12-48 1-8 9-9 11 0l4 18V32c0-7 10-7 10 0v32l4-38c1-8 11-7 10 1l-3 37 8-32c2-7 11-5 10 2l-10 42 12-18c4-6 12-1 8 6l-18 32c-6 10-16 14-24 14-9 0-16-4-20-10z',
  },
  thanks: {
    label: 'Thank You',
    ar: 'شكراً',
    motion: 'Touch chin, extend forward',
    hand: 'M52 102c-4-12-6-32-2-48 2-6 10-5 10 2v16l6-34c2-7 11-5 10 2l-4 32 9-26c2-7 11-4 9 3l-9 32 10-14c4-6 12-1 8 6l-16 26c-6 8-22 10-31 3z',
  },
  heart: {
    label: 'Please / Chest Circle',
    ar: 'من فضلك',
    motion: 'Gentle circle on chest',
    hand: 'M56 104c-8-10-14-28-14-44 0-10 8-12 10-2l4 20 4-36c1-8 11-8 11 0v34l6-32c2-7 11-5 10 2l-6 36 8-18c3-7 12-3 9 4l-14 32c-6 12-20 12-28 4z',
  },
  help: {
    label: 'Help / Lift Fist',
    ar: 'مساعدة',
    motion: 'Fist on palm, lift upward',
    hand: 'M40 88h80c6 0 10 5 10 10s-4 10-10 10H40c-6 0-10-5-10-10s4-10 10-10zm22-48h36c6 0 10 5 10 11v24H52V51c0-6 4-11 10-11z',
  },
  alif: {
    label: 'Alif (ا) / Thumb Up',
    ar: 'حرف الألف',
    motion: 'Closed fist, thumb straight up',
    hand: 'M64 30c0-8 12-8 12 0v28h18c6 0 10 5 10 11v22c0 12-9 21-21 21H65c-11 0-19-8-19-19V72c0-7 5-12 12-12h6V30z',
  },
  ba: {
    label: 'Ba (ب) / Joined Palm',
    ar: 'حرف الباء',
    motion: 'Four fingers joined upright',
    hand: 'M58 110c-9 0-14-8-14-18V46c0-7 10-7 10 0v24h4V32c0-7 10-7 10 0v38h4V34c0-7 10-7 10 0v36h4V42c0-7 10-7 10 0v48c0 11-9 20-20 20H58z',
  },
  ta: {
    label: 'Ta (ت) / Two Raised',
    ar: 'حرف التاء',
    motion: 'Index & middle fingers up',
    hand: 'M62 28c0-8 10-8 10 0v34h6V28c0-8 10-8 10 0v36h10c6 0 10 5 10 11v16c0 12-9 21-21 21H64c-11 0-20-9-20-20V76c0-7 5-12 12-12h6V28z',
  },
  mim: {
    label: 'Mim (م) / Curved Touch',
    ar: 'حرف الميم',
    motion: 'Fingers curl toward thumb',
    hand: 'M54 68c0-18 14-32 32-32s28 12 28 28c0 10-6 18-16 20v12c0 9-8 16-18 16H68c-10 0-18-8-18-18V76c0-3 2-6 4-8zm20 0c0 6 5 10 12 10s12-4 12-10-5-12-12-12-12 5-12 12z',
  },
  num1: {
    label: 'Number One (١)',
    ar: 'رقم واحد',
    motion: 'Raise index finger vertically',
    hand: 'M72 24c0-8 12-8 12 0v38h12c7 0 12 6 12 12v18c0 12-10 22-22 22H68c-12 0-22-10-22-22V76c0-7 6-12 12-12h14V24z',
  },
  num2: {
    label: 'Number Two (٢)',
    ar: 'رقم اثنان',
    motion: 'Raise index & middle in V',
    hand: 'M56 30c-2-7 8-10 10-3l12 36h4l12-36c2-7 12-4 10 3l-8 32h4c6 0 10 5 10 11v18c0 12-10 21-22 21H68c-12 0-22-9-22-21V73c0-6 4-11 10-11h6l-6-32z',
  },
  family: {
    label: 'Family Circle',
    ar: 'الأسرة',
    motion: 'Both hands form closing arc',
    hand: 'M42 74c0-20 16-36 38-36s38 16 38 36-16 36-38 36-38-16-38-36zm18 0c0 11 9 20 20 20s20-9 20-20-9-20-20-20-20 9-20 20z',
  },
  book: {
    label: 'Book / Open Pages',
    ar: 'كتاب',
    motion: 'Palms open outward like pages',
    hand: 'M34 46l42 10v50L34 96V46zm92 0l-42 10v50l42-10V46z',
  },
  medical: {
    label: 'Doctor / Pulse Check',
    ar: 'طبيب',
    motion: 'Tap inner wrist gently twice',
    hand: 'M44 68h72v36H44V68zm22-36h28v16h16v16H94v16H66V64H50V48h16V32z',
  },
  translate: {
    label: 'Interpreter',
    ar: 'مترجم إشارة',
    motion: 'Alternate fingertips upward',
    hand: 'M42 64c0-10 8-18 18-18h10l-8-10 8-8 20 22-20 22-8-8 8-10H60c-3 0-6 3-6 6v14H42V64zm76 28c0 10-8 18-18 18H90l8 10-8 8-20-22 20-22 8 8-8 10h10c3 0 6-3 6-6V78h12v14z',
  },
  work: {
    label: 'Work / Job',
    ar: 'عمل',
    motion: 'Tap wrists together steadily',
    hand: 'M36 62h88v46H36V62zm24-18h40v18H60V44zm10 8v10h20V52H70z',
  },
  question: {
    label: 'Question / Why',
    ar: 'سؤال',
    motion: 'Index curve + furrowed brows',
    hand: 'M80 28c16 0 28 11 28 25 0 11-7 18-17 22-5 2-6 5-6 10v4H72v-6c0-10 5-16 14-20 6-2 9-5 9-10 0-7-6-12-15-12s-14 4-16 11l-12-4c4-12 14-20 28-20zm-7 72h14v14H73v-14z',
  },
  ok: {
    label: 'Good / Okay',
    ar: 'تمام',
    motion: 'Steady thumbs-up + warm nod',
    hand: 'M68 28c0-8 12-8 12 0v26h20c7 0 12 6 12 13v20c0 12-10 22-22 22H60c-10 0-18-8-18-18V70c0-8 6-14 14-14h12V28z',
  },
  point: {
    label: 'Look / Focus',
    ar: 'انظر هنا',
    motion: 'Point clearly toward board/captions',
    hand: 'M72 22c0-8 12-8 12 0v42h14c6 0 10 5 10 11v18c0 11-9 21-21 21H65c-11 0-19-9-19-20V74c0-7 5-12 12-12h14V22z',
  },
};

export const SignIllustration: React.FC<{
  gestureKey?: string | null;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  isArabic?: boolean;
}> = ({ gestureKey = 'wave', size = 'md', showLabel = false, isArabic = false }) => {
  const key = gestureKey && GESTURE_PATHS[gestureKey] ? gestureKey : 'wave';
  const info = GESTURE_PATHS[key];
  const dims = size === 'sm' ? 'h-16 w-16' : size === 'lg' ? 'h-48 w-48' : 'h-28 w-28';

  return (
    <div className="flex flex-col items-center justify-center gap-2 text-center">
      <div
        className={`${dims} rounded-xl bg-[#E8F1F7] border border-[#D5DFEA] flex items-center justify-center text-[#193653] shrink-0`}
        role="img"
        aria-label={`${info.label} — ${info.motion}`}
      >
        <svg viewBox="0 0 160 144" className="w-[82%] h-[82%]" aria-hidden="true">
          <circle cx="80" cy="72" r="54" fill="#FFFFFF" stroke="#218C83" strokeWidth="2.5" strokeDasharray="6 6" opacity="0.85" />
          <path d={info.hand} fill="#193653" />
          <circle cx="80" cy="72" r="4" fill="#218C83" opacity="0.0" />
        </svg>
      </div>
      {showLabel && (
        <div className="max-w-[180px]">
          <p className="text-xs font-semibold text-[#193653] truncate">{isArabic ? info.ar : info.label}</p>
          <p className="text-[11px] text-[#4C627A] leading-snug">{info.motion}</p>
        </div>
      )}
    </div>
  );
};
