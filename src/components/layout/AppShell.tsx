import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Gamepad2,
  GraduationCap,
  HeartHandshake,
  Home,
  Languages,
  Library,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Shield,
  User,
  Users,
  X,
} from 'lucide-react';
import { ROLE_LABELS, UserRole, type AppRouteKey, type UserProfileDto } from '../../shared/dto.ts';
import { useI18n } from '../../lib/i18n.tsx';
import { PWAInstallButton } from './PWAWidgets.tsx';

interface NavItem {
  key: AppRouteKey;
  labelEn: string;
  labelAr: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'home', labelEn: 'Overview', labelAr: 'الرئيسية', icon: Home },
  { key: 'learning', labelEn: 'My Lessons', labelAr: 'الدروس', icon: GraduationCap },
  { key: 'dictionary', labelEn: 'Dictionary & Signs', labelAr: 'القاموس والإشارات', icon: Search },
  { key: 'assessments', labelEn: 'Quizzes & Games', labelAr: 'الاختبارات والألعاب', icon: Gamepad2 },
  { key: 'rewards', labelEn: 'Rewards & Avatar', labelAr: 'المكافآت والملف', icon: Award },
  { key: 'communication', labelEn: 'Calls & Captions', labelAr: 'المكالمات والترجمة', icon: MessageSquare },
  { key: 'family', labelEn: 'Family & Community', labelAr: 'الأسرة والمجتمع', icon: Users },
  { key: 'wellbeing', labelEn: 'Well-being', labelAr: 'الصحة النفسية', icon: HeartHandshake },
  { key: 'library', labelEn: 'Library & Offline', labelAr: 'المكتبة دون إنترنت', icon: Library },
  { key: 'safety', labelEn: 'Safety & Interpreters', labelAr: 'الأمان والمترجمون', icon: AlertTriangle },
  { key: 'career', labelEn: 'Career & Jobs', labelAr: 'المسار المهني والوظائف', icon: Briefcase },
  { key: 'admin', labelEn: 'Admin Console', labelAr: 'إدارة النظام', icon: Shield, adminOnly: true },
];

export const AppShell: React.FC<{
  activeRoute: AppRouteKey;
  onNavigate: (r: AppRouteKey) => void;
  profile: UserProfileDto | null;
  unreadNotifications: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenSOS: () => void;
  children: React.ReactNode;
}> = ({ activeRoute, onNavigate, profile, unreadNotifications, onSignIn, onSignOut, onOpenSOS, children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { lang, setLang, textScale, setTextScale, t } = useI18n();

  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || profile?.role === UserRole.Admin);
  const activeItem = NAV_ITEMS.find((i) => i.key === activeRoute);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#193653] text-white">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNavigate('home');
            setMobileOpen(false);
          }}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap cursor-pointer"
        >
          Ishara Hub
        </button>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Prominent accessible SOS trigger */}
      <div className="p-4 border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            onOpenSOS();
          }}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] px-4 py-2.5 text-sm font-bold text-white transition-colors cursor-pointer"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t('Emergency SOS', 'طوارئ SOS')}</span>
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5" aria-label="Dashboard navigation">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onNavigate(item.key);
                setMobileOpen(false);
              }}
              aria-current={active ? 'page' : undefined}
              className={`w-full min-h-[40px] flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer text-start ${
                active
                  ? 'bg-[#218C83] text-white'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t(item.labelEn, item.labelAr)}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom account strip */}
      <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2 text-xs text-white/75">
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 font-medium text-white cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'en' ? 'العربية (RTL)' : 'English'}</span>
          </button>
          <select
            aria-label="Text size"
            value={textScale}
            onChange={(e) => setTextScale(e.target.value as 'normal' | 'large' | 'xlarge')}
            className="rounded-lg bg-white/10 border border-white/15 px-2 py-1.5 text-xs text-white cursor-pointer"
          >
            <option value="normal" className="text-[#193653]">A</option>
            <option value="large" className="text-[#193653]">A+</option>
            <option value="xlarge" className="text-[#193653]">A++</option>
          </select>
        </div>

        {profile ? (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onNavigate('profile');
                setMobileOpen(false);
              }}
              className="flex items-center gap-2.5 min-w-0 text-start hover:opacity-90 cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full bg-[#218C83] flex items-center justify-center text-sm font-bold text-white shrink-0">
                {profile.displayName.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{profile.displayName}</p>
                <p className="text-[11px] text-white/70 truncate">
                  {t(ROLE_LABELS[profile.role].en, ROLE_LABELS[profile.role].ar)}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              className="p-2 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="w-full rounded-lg bg-[#218C83] hover:bg-[#196f68] px-3 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            {t('Sign In to Save Progress', 'سجل الدخول لحفظ تقدمك')}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6F8]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[268px] h-full shadow-xl">{sidebarContent}</div>
          <div className="flex-1 bg-[#193653]/50" onClick={() => setMobileOpen(false)} aria-hidden="true" />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#D5DFEA] px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-[#D5DFEA] text-[#193653] hover:bg-[#E8F1F7] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-[#4C627A] hidden sm:inline whitespace-nowrap">Ishara Hub</span>
              <span className="text-[#94A3B8] hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-[#193653] truncate">
                {activeItem
                  ? t(activeItem.labelEn, activeItem.labelAr)
                  : activeRoute === 'notifications'
                  ? t('Notifications', 'الإشعارات')
                  : t('Profile & Settings', 'الملف الشخصي')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton />
            {profile && (
              <span className="hidden sm:inline text-xs text-[#4C627A] font-mono-num whitespace-nowrap">
                {profile.walletBalance} coins · {profile.currentStreak}d streak
              </span>
            )}
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              aria-label={`Notifications${unreadNotifications > 0 ? `, ${unreadNotifications} unread` : ''}`}
              className="relative p-2 rounded-lg border border-[#D5DFEA] text-[#193653] hover:bg-[#E8F1F7] cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] rounded-full bg-[#B91C1C] px-1 text-[10px] font-bold text-white flex items-center justify-center">
                  {unreadNotifications}
                </span>
              )}
            </button>
            {profile ? (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                aria-label="Open profile"
                className="p-2 rounded-lg border border-[#D5DFEA] text-[#193653] hover:bg-[#E8F1F7] cursor-pointer"
              >
                <User className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="rounded-lg bg-[#218C83] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#196f68] cursor-pointer whitespace-nowrap"
              >
                {t('Sign In', 'دخول')}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 lg:px-8 py-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
};
