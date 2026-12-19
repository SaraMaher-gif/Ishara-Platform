import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../lib/pwa.ts';
import { Modal } from '../ui/Primitives.tsx';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOS, setShowIOS] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-lg border border-[#D5DFEA] bg-white px-3 py-1.5 text-xs font-semibold text-[#193653] hover:bg-[#E8F1F7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-[#218C83]" aria-hidden="true" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOS(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5DFEA] bg-white px-3 py-1.5 text-xs font-semibold text-[#193653] hover:bg-[#E8F1F7] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#218C83]" aria-hidden="true" />
          Install on iOS
        </button>
        <Modal open={showIOS} title="Install Ishara Hub on iPhone / iPad" onClose={() => setShowIOS(false)}>
          <ol className="space-y-2 text-sm text-[#4C627A] list-decimal list-inside">
            <li>Tap the <strong>Share</strong> button in Safari.</li>
            <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
            <li>Open Ishara Hub offline anytime for saved lessons and emergency cards.</li>
          </ol>
        </Modal>
      </>
    );
  }

  return null;
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#B45309] px-4 py-2 text-xs font-semibold text-white border border-[#92400E]"
      role="status"
    >
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>Offline Mode — Saved lessons, library packs, and emergency instructions remain available.</span>
    </div>
  );
};
