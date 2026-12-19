import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { I18nProvider, useI18n } from './lib/i18n.tsx';
import { auth, logOut, signInWithGoogle } from './lib/firebase.ts';
import { api } from './lib/api.ts';
import { type AppRouteKey, type UserProfileDto } from './shared/dto.ts';
import { AppShell } from './components/layout/AppShell.tsx';
import { OfflineBanner } from './components/layout/PWAWidgets.tsx';
import { FeedbackBanner } from './components/ui/Primitives.tsx';
import { LandingPage } from './features/landing/LandingPage.tsx';
import { RoleHome } from './features/dashboard/RoleHome.tsx';
import { ProfileView } from './features/auth/ProfileView.tsx';
import { LearningHub } from './features/learning/LearningHub.tsx';
import { DictionaryHub } from './features/dictionary/DictionaryHub.tsx';
import { QuizzesGames } from './features/assessments/QuizzesGames.tsx';
import { RewardsHub } from './features/gamification/RewardsHub.tsx';
import { CommsHub } from './features/communication/CommsHub.tsx';
import { FamilyHub } from './features/family/FamilyHub.tsx';
import { WellbeingHub } from './features/wellbeing/WellbeingHub.tsx';
import { LibraryHub } from './features/library/LibraryHub.tsx';
import { SafetyHub } from './features/safety/SafetyHub.tsx';
import { CareerHub } from './features/career/CareerHub.tsx';
import { AdminConsole } from './features/admin/AdminConsole.tsx';
import { NotificationsPanel } from './features/notifications/NotificationsPanel.tsx';

function formatAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  if (code === 'auth/popup-closed-by-user') return 'Sign-in was cancelled before finishing.';
  if (code === 'auth/popup-blocked') return 'Your browser blocked the sign-in popup. Please allow popups and try again.';
  if (code === 'auth/unauthorized-domain') return 'This preview domain is not authorized for Google Sign-In yet.';
  if (err instanceof Error && err.message) return err.message;
  return 'Unable to sign in right now. Please try again.';
}

const AppContent: React.FC = () => {
  const { setLang, setTextScale, t } = useI18n();
  const [view, setView] = useState<'landing' | 'app'>('landing');
  const [activeRoute, setActiveRoute] = useState<AppRouteKey>('home');
  const [profile, setProfile] = useState<UserProfileDto | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const loadUnreadCount = useCallback(async () => {
    try {
      const data = await api.get<{ notifications: Array<{ isRead: boolean }> }>('/api/notifications');
      setUnreadNotifications(data.notifications.filter((n) => !n.isRead).length);
    } catch {
      // Ignore quietly when offline or signed out
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const data = await api.get<{ profile: UserProfileDto }>('/api/me');
      setProfile(data.profile);
      setLang(data.profile.preferredLanguage);
      setTextScale(data.profile.textSizePref);
      await loadUnreadCount();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not load your profile.');
    }
  }, [loadUnreadCount, setLang, setTextScale]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        await refreshProfile();
      } else {
        setProfile(null);
        setUnreadNotifications(0);
      }
      setAuthChecked(true);
    });
    return () => unsubscribe();
  }, [refreshProfile]);

  const handleNavigate = (route: AppRouteKey) => {
    setActiveRoute(route);
    setView('app');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleEnterApp = (route: AppRouteKey = 'home') => {
    handleNavigate(route);
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
      setView('app');
    } catch (err) {
      setAuthError(formatAuthError(err));
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      await logOut();
      setProfile(null);
      setUnreadNotifications(0);
      setActiveRoute('home');
      setView('landing');
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-out failed. Please try again.');
    }
  };

  const isSignedIn = Boolean(profile);

  const renderRoute = () => {
    switch (activeRoute) {
      case 'home':
        return <RoleHome profile={profile} onNavigate={handleNavigate} onSignIn={handleSignIn} />;
      case 'learning':
        return <LearningHub isSignedIn={isSignedIn} onProfileRefresh={refreshProfile} onNavigate={handleNavigate} />;
      case 'dictionary':
        return <DictionaryHub isSignedIn={isSignedIn} />;
      case 'assessments':
        return <QuizzesGames isSignedIn={isSignedIn} onProfileRefresh={refreshProfile} />;
      case 'rewards':
        return <RewardsHub isSignedIn={isSignedIn} onProfileRefresh={refreshProfile} />;
      case 'communication':
        return <CommsHub profile={profile} />;
      case 'family':
        return <FamilyHub profile={profile} />;
      case 'wellbeing':
        return <WellbeingHub isSignedIn={isSignedIn} />;
      case 'library':
        return <LibraryHub isSignedIn={isSignedIn} />;
      case 'safety':
        return <SafetyHub isSignedIn={isSignedIn} />;
      case 'career':
        return <CareerHub isSignedIn={isSignedIn} onProfileRefresh={refreshProfile} />;
      case 'admin':
        return <AdminConsole />;
      case 'notifications':
        return (
          <NotificationsPanel
            isSignedIn={isSignedIn}
            onNavigate={handleNavigate}
            onUnreadChange={setUnreadNotifications}
          />
        );
      case 'profile':
        return profile ? (
          <ProfileView
            profile={profile}
            onUpdated={(updated) => {
              setProfile(updated);
              loadUnreadCount();
            }}
          />
        ) : (
          <div className="max-w-lg rounded-2xl border border-[#D5DFEA] bg-white p-8 space-y-4">
            <h1 className="font-display text-xl font-bold text-[#193653]">
              {t('Sign in to manage your profile', 'سجل الدخول لإدارة ملفك الشخصي')}
            </h1>
            <p className="text-sm text-[#4C627A]">
              {t(
                'Save your Egyptian Sign Language progress, accessibility settings, captions size, role requests, and emergency contacts.',
                'احفظ تقدمك في لغة الإشارة المصرية وإعدادات إمكانية الوصول وحجم الترجمة وطلبات الأدوار وجهات اتصال الطوارئ.',
              )}
            </p>
            <button
              type="button"
              onClick={handleSignIn}
              className="rounded-lg bg-[#218C83] hover:bg-[#196f68] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              {t('Sign In with Google', 'تسجيل الدخول عبر Google')}
            </button>
          </div>
        );
      default:
        return <RoleHome profile={profile} onNavigate={handleNavigate} onSignIn={handleSignIn} />;
    }
  };

  return (
    <>
      {authError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,520px)] shadow-lg">
          <FeedbackBanner tone="error" message={authError} onDismiss={() => setAuthError(null)} />
        </div>
      )}

      {!authChecked ? (
        <div className="min-h-screen bg-[#F4F6F8] flex items-center justify-center">
          <p className="text-sm font-medium text-[#4C627A]">Loading Ishara Hub...</p>
        </div>
      ) : view === 'landing' ? (
        <LandingPage isSignedIn={isSignedIn} onSignIn={handleSignIn} onEnterApp={handleEnterApp} />
      ) : (
        <AppShell
          activeRoute={activeRoute}
          onNavigate={handleNavigate}
          profile={profile}
          unreadNotifications={unreadNotifications}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onOpenSOS={() => handleNavigate('safety')}
        >
          {renderRoute()}
        </AppShell>
      )}

      <OfflineBanner />
    </>
  );
};

export default function App() {
  return (
    <I18nProvider>
      <AppContent />
    </I18nProvider>
  );
}
