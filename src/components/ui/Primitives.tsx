import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Hand, Info, X } from 'lucide-react';

export const SafeImage: React.FC<{
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}> = ({ src, alt, className = 'w-full h-48 object-cover', fallbackTitle }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} bg-[#E8F1F7] flex flex-col items-center justify-center gap-2 text-[#193653] p-4 text-center`}
        role="img"
        aria-label={alt}
      >
        <Hand className="w-8 h-8 text-[#218C83]" aria-hidden="true" />
        {fallbackTitle && <span className="text-xs font-medium text-[#4C627A]">{fallbackTitle}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

// Dual-coded semantic label (never color alone — icon + text label)
export const StatusLabel: React.FC<{
  tone: 'success' | 'warning' | 'danger' | 'neutral' | 'info';
  label: string;
}> = ({ tone, label }) => {
  const map = {
    success: { icon: CheckCircle2, cls: 'text-[#15803D]' },
    warning: { icon: Clock, cls: 'text-[#B45309]' },
    danger: { icon: AlertCircle, cls: 'text-[#B91C1C]' },
    neutral: { icon: Info, cls: 'text-[#4C627A]' },
    info: { icon: Info, cls: 'text-[#218C83]' },
  };
  const { icon: Icon, cls } = map[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${cls}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

export const ProgressBar: React.FC<{ value: number; label?: string }> = ({ value, label }) => {
  const clamped = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div className="w-full">
      {label && (
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="font-medium text-[#193653]">{label}</span>
          <span className="font-mono-num text-[#4C627A]">{clamped}%</span>
        </div>
      )}
      <div
        className="w-full h-2.5 bg-[#E8F1F7] rounded-full overflow-hidden border border-[#D5DFEA]"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || 'Progress'}
      >
        <div
          className="h-full bg-[#218C83] transition-all duration-200"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="rounded-xl border border-[#D5DFEA] bg-white p-8 text-center">
    <h3 className="text-base font-semibold text-[#193653]">{title}</h3>
    <p className="mt-1.5 text-sm text-[#4C627A] max-w-md mx-auto">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 inline-flex items-center justify-center rounded-lg bg-[#218C83] px-4 py-2 text-sm font-semibold text-white hover:bg-[#196f68] transition-colors cursor-pointer whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const SkeletonRows: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="space-y-3" aria-busy="true" aria-label="Loading content">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-16 rounded-xl bg-[#E8F1F7]/70 animate-pulse border border-[#D5DFEA]" />
    ))}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#193653]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-[#D5DFEA] p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-4">
          <h2 id="modal-title" className="text-lg font-bold text-[#193653]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-[#4C627A] hover:bg-[#E8F1F7] hover:text-[#193653] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const FeedbackBanner: React.FC<{
  tone: 'success' | 'error' | 'info';
  message: string;
  onDismiss?: () => void;
}> = ({ tone, message, onDismiss }) => {
  const styles =
    tone === 'success'
      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
      : tone === 'error'
      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
      : 'bg-[#E8F1F7] border-[#CBD5E1] text-[#193653]';

  const Icon = tone === 'success' ? CheckCircle2 : tone === 'error' ? AlertCircle : Info;

  return (
    <div
      className={`rounded-xl border px-4 py-3 text-sm flex items-start justify-between gap-3 ${styles}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss message" className="opacity-70 hover:opacity-100 cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
