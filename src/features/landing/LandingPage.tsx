import React from 'react';
import { ArrowRight, BookOpen, CheckCircle2, MessageSquare, ShieldCheck, Users } from 'lucide-react';
import { PublicHeader } from '../../components/layout/PublicHeader.tsx';
import { SafeImage } from '../../components/ui/Primitives.tsx';
import { SignIllustration } from '../../components/ui/SignIllustration.tsx';
import { MEDIA } from '../../lib/media.ts';
import { useI18n } from '../../lib/i18n.tsx';
import type { AppRouteKey } from '../../shared/dto.ts';

export const LandingPage: React.FC<{
  isSignedIn: boolean;
  onSignIn: () => void;
  onEnterApp: (route?: AppRouteKey) => void;
}> = ({ isSignedIn, onSignIn, onEnterApp }) => {
  const { lang, setLang, t } = useI18n();

  return (
    <div id="top" className="min-h-screen bg-[#F4F6F8] text-[#193653]">
      <PublicHeader
        isSignedIn={isSignedIn}
        onSignIn={onSignIn}
        onExplore={() => onEnterApp('home')}
      />

      {/* Hero Split — balanced 2-column with items-stretch */}
      <section className="max-w-7xl mx-auto px-6 py-12 lg:py-16">
        <div className="grid lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-semibold text-[#218C83] mb-3">
              {t('Egyptian Sign Language · Inclusive Education', 'لغة الإشارة المصرية · التعليم الدامج')}
            </p>
            <h1 className="font-display text-balance text-4xl lg:text-[48px] font-bold tracking-tight leading-[1.12] text-[#193653]">
              {t(
                'Learn, communicate, and thrive in Egyptian Sign Language.',
                'تعلّم وتواصل وازدهر بلغة الإشارة المصرية.',
              )}
            </h1>
            <p className="mt-5 text-base lg:text-lg text-[#4C627A] leading-relaxed max-w-[60ch]">
              {t(
                'One accessible platform built for deaf and hard-of-hearing learners, families, teachers, interpreters, and employers across Egypt.',
                'منصة شاملة وميسّرة للصم وضعاف السمع والأسر والمعلمين والمترجمين وأصحاب العمل في مصر.',
              )}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onEnterApp('learning')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#218C83] hover:bg-[#196f68] px-6 py-3 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{t('Start Learning Free', 'ابدأ التعلم الآن')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onEnterApp('dictionary')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#193653]/25 bg-white hover:bg-[#E8F1F7] px-5 py-3 text-sm font-semibold text-[#193653] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{t('Browse Dictionary', 'تصفح القاموس')}</span>
              </button>
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
                className="text-sm font-medium text-[#4C627A] hover:text-[#193653] underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                {lang === 'en' ? 'العربية (RTL)' : 'Switch to English'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-[#D5DFEA] bg-white">
              <SafeImage
                src={MEDIA.heroLearning}
                alt="Egyptian learners and an instructor communicating warmly using sign language in a sunlit learning center"
                className="w-full h-full object-cover"
                fallbackTitle="Ishara Hub Inclusive Classroom"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column summary strip below hero */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-b border-[#D5DFEA] py-6">
          <div>
            <p className="font-mono-num text-2xl font-bold text-[#193653]">3 Levels</p>
            <p className="text-xs text-[#4C627A] mt-0.5">Beginner, Intermediate, Advanced</p>
          </div>
          <div>
            <p className="font-mono-num text-2xl font-bold text-[#193653]">8 Roles</p>
            <p className="text-xs text-[#4C627A] mt-0.5">Dedicated dashboards & permissions</p>
          </div>
          <div>
            <p className="font-mono-num text-2xl font-bold text-[#193653]">Offline Ready</p>
            <p className="text-xs text-[#4C627A] mt-0.5">Saved lessons & emergency cards</p>
          </div>
          <div>
            <p className="font-mono-num text-2xl font-bold text-[#193653]">WCAG 2.2 AA</p>
            <p className="text-xs text-[#4C627A] mt-0.5">High contrast, RTL & live captions</p>
          </div>
        </div>
      </section>

      {/* Learning Pathway Section */}
      <section id="learning" className="bg-white border-t border-b border-[#D5DFEA] py-14">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl lg:text-3xl font-bold text-[#193653]">
              {t('Structured Egyptian Sign Language Curriculum', 'منهج متدرج للغة الإشارة المصرية')}
            </h2>
            <p className="mt-2 text-sm lg:text-base text-[#4C627A]">
              {t(
                'Progress through alphabet, numbers, daily conversations, grammar, and real-world scenarios with quizzes and four interactive practice games.',
                'تدرج في تعلم الأبجدية والأرقام والمحادثات اليومية والقواعد ومواقف الحياة عبر اختبارات وأربع ألعاب تفاعلية.',
              )}
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                num: '01.',
                title: t('Beginner Foundations', 'أساسيات المبتدئين'),
                meta: 'Alphabet · Numbers · Greetings',
                desc: 'Build confident handshapes, eye contact, and polite everyday expressions at your own playback speed.',
                img: MEDIA.lessonBasics,
              },
              {
                num: '02.',
                title: t('Intermediate Fluency', 'الطلاقة المتوسطة'),
                meta: 'Grammar · Family · School',
                desc: 'Master topic-comment sentence structure, visual questions, and home-school communication.',
                img: MEDIA.familyGuidance,
              },
              {
                num: '03.',
                title: t('Advanced & Career', 'المستوى المتقدم والعمل'),
                meta: 'Healthcare · Civic · Interviews',
                desc: 'Handle clinic visits, public transit, inclusive team meetings, and job interviews smoothly.',
                img: MEDIA.careerWorkshop,
              },
            ].map((card) => (
              <div key={card.num} className="rounded-xl border border-[#D5DFEA] bg-[#F4F6F8]/50 overflow-hidden flex flex-col">
                <SafeImage src={card.img} alt={card.title} className="w-full h-44 object-cover" />
                <div className="p-5 flex-1 flex flex-col">
                  <p className="text-xs text-[#4C627A] mb-1">{card.meta}</p>
                  <h3 className="font-display text-lg font-bold text-[#193653]">
                    {card.num} {card.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#4C627A] leading-relaxed flex-1">{card.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Dictionary Preview */}
      <section id="dictionary" className="max-w-7xl mx-auto px-6 py-14">
        <div className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl lg:text-3xl font-bold text-[#193653]">
              {t('Visual Dictionary & Daily Sign', 'القاموس البصري وإشارة اليوم')}
            </h2>
            <p className="mt-3 text-sm lg:text-base text-[#4C627A] leading-relaxed">
              {t(
                'Search Egyptian Sign Language words in English or Arabic, save favorites for review, track the Daily Sign archive, and propose new verified entries.',
                'ابحث عن الإشارات باللغتين الإنجليزية والعربية، واحفظ المفضلة، وتابع أرشيف إشارة اليوم.',
              )}
            </p>
            <button
              type="button"
              onClick={() => onEnterApp('dictionary')}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#193653] hover:bg-[#12273c] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>{t('Open Dictionary', 'افتح القاموس')}</span>
            </button>
          </div>
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { key: 'wave', en: 'Salam', ar: 'سلام' },
              { key: 'thanks', en: 'Thank You', ar: 'شكراً' },
              { key: 'help', en: 'Help', ar: 'مساعدة' },
              { key: 'family', en: 'Family', ar: 'أسرة' },
            ].map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => onEnterApp('dictionary')}
                className="rounded-xl border border-[#D5DFEA] bg-white p-4 hover:border-[#218C83] transition-colors cursor-pointer flex flex-col items-center gap-2"
              >
                <SignIllustration gestureKey={s.key} size="sm" />
                <span className="text-sm font-semibold text-[#193653]">{t(s.en, s.ar)}</span>
                <span className="text-xs text-[#4C627A] font-arabic">{lang === 'en' ? s.ar : s.en}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Communication & Support Strip */}
      <section id="communication" className="bg-[#193653] text-white py-14">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-3 gap-8">
            <div className="space-y-3">
              <MessageSquare className="w-6 h-6 text-[#5eead4]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold">{t('Video Calls & Live Captions', 'مكالمات فيديو وترجمة فورية')}</h3>
              <p className="text-sm text-white/80 leading-relaxed">
                WebRTC peer calling, real-time WebSocket lecture captions for classrooms, and adjustable social conversation transcripts.
              </p>
              <button
                type="button"
                onClick={() => onEnterApp('communication')}
                className="text-sm font-semibold text-[#5eead4] hover:underline underline-offset-4 cursor-pointer"
              >
                Open Communication Hub →
              </button>
            </div>
            <div id="support" className="space-y-3">
              <ShieldCheck className="w-6 h-6 text-[#5eead4]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold">{t('Emergency SOS & Interpreters', 'الطوارئ والمترجمون')}</h3>
              <p className="text-sm text-white/80 leading-relaxed">
                One-tap emergency requests, trusted contacts, offline safety instructions, and conflict-checked interpreter booking.
              </p>
              <button
                type="button"
                onClick={() => onEnterApp('safety')}
                className="text-sm font-semibold text-[#5eead4] hover:underline underline-offset-4 cursor-pointer"
              >
                Open Safety Center →
              </button>
            </div>
            <div className="space-y-3">
              <Users className="w-6 h-6 text-[#5eead4]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold">{t('Family, Well-being & Careers', 'الأسرة والصحة والوظائف')}</h3>
              <p className="text-sm text-white/80 leading-relaxed">
                Parent progress tracking, teacher messaging, confidential bullying reports, accessible library books, and inclusive job listings.
              </p>
              <button
                type="button"
                onClick={() => onEnterApp('career')}
                className="text-sm font-semibold text-[#5eead4] hover:underline underline-offset-4 cursor-pointer"
              >
                Explore Career Opportunities →
              </button>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-white border-t border-[#D5DFEA] py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#4C627A]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#218C83]" aria-hidden="true" />
            <span>Ishara Hub — Egyptian Sign Language Learning & Communication Platform</span>
          </div>
          <span>Accessible design · Keyboard & screen-reader ready · Offline PWA</span>
        </div>
      </footer>
    </div>
  );
};
