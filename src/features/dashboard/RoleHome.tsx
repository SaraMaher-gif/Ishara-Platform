import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Briefcase, Calendar, GraduationCap, MessageSquare, ShieldAlert } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { useI18n } from '../../lib/i18n.tsx';
import { ROLE_LABELS, UserRole, type AppRouteKey, type UserProfileDto } from '../../shared/dto.ts';
import { ProgressBar, SafeImage, StatusLabel } from '../../components/ui/Primitives.tsx';
import { MEDIA } from '../../lib/media.ts';

interface Announcement {
  id: number;
  title: string;
  body: string;
  audienceRole: string;
  authorName: string;
  createdAt: string;
}

export const RoleHome: React.FC<{
  profile: UserProfileDto | null;
  onNavigate: (r: AppRouteKey) => void;
  onSignIn: () => void;
}> = ({ profile, onNavigate, onSignIn }) => {
  const { t } = useI18n();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [overallPct, setOverallPct] = useState(0);
  const [dailySign, setDailySign] = useState<{ term: string; termAr: string; tip: string } | null>(null);

  useEffect(() => {
    api.get<{ announcements: Announcement[] }>('/api/announcements').then((d) => setAnnouncements(d.announcements)).catch(() => {});
    api.get<{ levels: Array<{ progressPercentage: number }> }>('/api/learning/curriculum')
      .then((d) => {
        if (d.levels.length) {
          const avg = Math.round(d.levels.reduce((acc, l) => acc + l.progressPercentage, 0) / d.levels.length);
          setOverallPct(avg);
        }
      })
      .catch(() => {});
    api.get<{ dailyHistory: Array<{ sign: { term: string; termAr: string }; tip: string }> }>('/api/dictionary')
      .then((d) => {
        if (d.dailyHistory[0]) {
          setDailySign({ term: d.dailyHistory[0].sign.term, termAr: d.dailyHistory[0].sign.termAr, tip: d.dailyHistory[0].tip });
        }
      })
      .catch(() => {});
  }, [profile]);

  const role = profile?.role ?? UserRole.Learner;

  return (
    <div className="space-y-8">
      {/* Welcome header */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 rounded-2xl border border-[#D5DFEA] bg-white p-6 lg:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-[#218C83]">
              {profile
                ? `${t(ROLE_LABELS[role].en, ROLE_LABELS[role].ar)} Dashboard`
                : t('Guest Explorer Mode', 'وضع الاستكشاف للضيوف')}
            </p>
            <h1 className="font-display text-2xl lg:text-3xl font-bold text-[#193653] mt-1">
              {profile
                ? t(`Welcome back, ${profile.displayName}`, `مرحباً بعودتك، ${profile.displayName}`)
                : t('Welcome to Ishara Hub', 'مرحباً بك في منصة إشارة')}
            </h1>
            <p className="mt-2 text-sm text-[#4C627A] max-w-xl">
              {role === UserRole.Parent
                ? 'Monitor linked children, review weak topic insights, and message assigned teachers securely.'
                : role === UserRole.Teacher
                ? 'Manage assigned students, live lecture caption sessions, feedback notes, and classroom announcements.'
                : role === UserRole.Interpreter
                ? 'Review upcoming interpreting requests, manage specializations, and keep your availability current.'
                : role === UserRole.Psychologist
                ? 'Support learners with confidence guides, bullying recovery resources, and confidential support requests.'
                : role === UserRole.EmergencyContact
                ? 'Monitor accessible emergency notifications and confirm alert acknowledgements promptly.'
                : role === UserRole.Admin
                ? 'Oversee platform accounts, role approvals, dictionary contributions, safety reports, and job listings.'
                : 'Continue your Egyptian Sign Language path, check today’s Daily Sign, and practice with interactive games.'}
            </p>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate(role === UserRole.Admin ? 'admin' : role === UserRole.Parent ? 'family' : role === UserRole.Interpreter ? 'safety' : 'learning')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#218C83] hover:bg-[#196f68] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <span>{t('Continue Workspace', 'متابعة العمل')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {!profile && (
              <button
                type="button"
                onClick={onSignIn}
                className="rounded-lg border border-[#D5DFEA] bg-white hover:bg-[#E8F1F7] px-4 py-2.5 text-sm font-semibold text-[#193653] cursor-pointer whitespace-nowrap"
              >
                {t('Sign In with Google', 'تسجيل الدخول عبر Google')}
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-[#D5DFEA] bg-white overflow-hidden flex flex-col">
          <SafeImage src={MEDIA.lessonBasics} alt="ESL teacher demonstrating sign" className="w-full h-36 object-cover" />
          <div className="p-5 flex-1 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-[#218C83]">{t('Daily Sign', 'إشارة اليوم')}</p>
              <h2 className="font-display text-lg font-bold text-[#193653] mt-0.5">
                {dailySign ? `${dailySign.term}` : 'Salam (Hello)'}
              </h2>
              {dailySign && (
                <p className="text-xs text-[#4C627A] mt-1 font-arabic">{dailySign.termAr} · {dailySign.tip}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dictionary')}
              className="mt-4 text-xs font-semibold text-[#193653] hover:text-[#218C83] text-start cursor-pointer"
            >
              View dictionary & archive →
            </button>
          </div>
        </div>
      </div>

      {/* Role-neutral 4-stat bar (tabular numerals) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#D5DFEA] bg-white p-4">
          <p className="text-xs text-[#4C627A]">Curriculum Progress</p>
          <p className="font-mono-num text-2xl font-bold text-[#193653] mt-1">{overallPct}%</p>
          <div className="mt-2"><ProgressBar value={overallPct} /></div>
        </div>
        <div className="rounded-xl border border-[#D5DFEA] bg-white p-4">
          <p className="text-xs text-[#4C627A]">Virtual Coins</p>
          <p className="font-mono-num text-2xl font-bold text-[#193653] mt-1">{profile?.walletBalance ?? 0}</p>
          <p className="text-xs text-[#4C627A] mt-2">Spend in Avatar Shop</p>
        </div>
        <div className="rounded-xl border border-[#D5DFEA] bg-white p-4">
          <p className="text-xs text-[#4C627A]">Daily Streak</p>
          <p className="font-mono-num text-2xl font-bold text-[#193653] mt-1">{profile?.currentStreak ?? 0}d</p>
          <p className="text-xs text-[#4C627A] mt-2">Longest: {profile?.longestStreak ?? 0} days</p>
        </div>
        <div className="rounded-xl border border-[#D5DFEA] bg-white p-4">
          <p className="text-xs text-[#4C627A]">Account Status</p>
          <div className="mt-2">
            <StatusLabel
              tone={profile ? (profile.roleApprovalStatus === 'approved' ? 'success' : 'warning') : 'neutral'}
              label={profile ? (profile.roleApprovalStatus === 'approved' ? 'Active Member' : 'Pending Approval') : 'Guest Preview'}
            />
          </div>
          <p className="text-xs text-[#4C627A] mt-2">{profile ? ROLE_LABELS[role].en : 'Sign in to persist'}</p>
        </div>
      </div>

      {/* Quick Modules Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { route: 'learning' as AppRouteKey, icon: GraduationCap, title: 'Lessons & Curriculum', desc: 'Beginner to Advanced lessons with playback speed and written explanations.' },
          { route: 'assessments' as AppRouteKey, icon: BookOpen, title: 'Quizzes & Mini-Games', desc: 'Auto-graded assessments, Fingerspelling, Sign-to-Meaning, and Camera practice.' },
          { route: 'communication' as AppRouteKey, icon: MessageSquare, title: 'Calls & Live Captions', desc: 'WebRTC video calls, classroom caption broadcasting, and sign translation.' },
          { route: 'safety' as AppRouteKey, icon: ShieldAlert, title: 'Emergency & Interpreters', desc: 'One-tap SOS, trusted contacts, and non-overlapping interpreter booking.' },
          { route: 'library' as AppRouteKey, icon: Calendar, title: 'Library & Offline Packs', desc: 'Books, stories, cartoons, and IndexedDB offline downloads.' },
          { route: 'career' as AppRouteKey, icon: Briefcase, title: 'Career & Job Board', desc: 'Interview prep lessons, saved jobs, and accessible job applications.' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => onNavigate(item.route)}
              className="rounded-xl border border-[#D5DFEA] bg-white hover:border-[#218C83] p-5 text-start transition-colors cursor-pointer flex flex-col gap-2"
            >
              <Icon className="w-5 h-5 text-[#218C83]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#193653]">{item.title}</h3>
              <p className="text-sm text-[#4C627A] leading-relaxed">{item.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Announcements */}
      <section className="rounded-xl border border-[#D5DFEA] bg-white p-6">
        <h2 className="font-display text-lg font-bold text-[#193653] mb-4">{t('Platform Announcements', 'إعلانات المنصة')}</h2>
        {announcements.length === 0 ? (
          <p className="text-sm text-[#4C627A]">No announcements posted yet.</p>
        ) : (
          <div className="divide-y divide-[#E8F1F7]">
            {announcements.map((a) => (
              <div key={a.id} className="py-3 first:pt-0 last:pb-0">
                <p className="text-sm font-semibold text-[#193653]">{a.title}</p>
                <p className="text-sm text-[#4C627A] mt-0.5">{a.body}</p>
                <p className="text-xs text-[#64748B] mt-1">
                  {a.authorName} · {a.audienceRole} · {new Date(a.createdAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
