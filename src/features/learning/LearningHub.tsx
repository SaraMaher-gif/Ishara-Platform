// FR1 Learning System + FR18 Offline Lesson Save
import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, Eye, EyeOff, Lock, Pause, Play } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { saveOfflinePack } from '../../lib/offline-store.ts';
import { SignIllustration } from '../../components/ui/SignIllustration.tsx';
import { FeedbackBanner, ProgressBar, SafeImage, SkeletonRows, StatusLabel } from '../../components/ui/Primitives.tsx';
import { useI18n } from '../../lib/i18n.tsx';
import type { AppRouteKey } from '../../shared/dto.ts';

interface SignStep {
  step: number;
  cue: string;
  cueAr: string;
  gestureKey: string;
}

interface LessonItem {
  id: number;
  title: string;
  titleAr: string;
  category: string;
  summary: string;
  explanation: string;
  explanationAr: string;
  durationMinutes: number;
  coinReward: number;
  mediaUrl: string | null;
  signSteps: SignStep[];
  completed: boolean;
}

interface LevelItem {
  id: number;
  slug: string;
  title: string;
  titleAr: string;
  description: string;
  unlocked: boolean;
  progressPercentage: number;
  completedCount: number;
  totalLessons: number;
  passedFinal: boolean;
  finalQuizId: number | null;
  lessons: LessonItem[];
}

export const LearningHub: React.FC<{
  isSignedIn: boolean;
  onProfileRefresh: () => void;
  onNavigate: (r: AppRouteKey) => void;
}> = ({ isSignedIn, onProfileRefresh, onNavigate }) => {
  const { lang, t } = useI18n();
  const [levels, setLevels] = useState<LevelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLevelId, setSelectedLevelId] = useState<number | null>(null);
  const [activeLesson, setActiveLesson] = useState<LessonItem | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showExplanation, setShowExplanation] = useState(true);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error' | 'info'; msg: string } | null>(null);

  const loadCurriculum = async () => {
    setLoading(true);
    try {
      const data = await api.get<{ levels: LevelItem[] }>('/api/learning/curriculum');
      setLevels(data.levels);
      if (data.levels.length && !selectedLevelId) {
        setSelectedLevelId(data.levels[0].id);
        if (data.levels[0].lessons[0]) setActiveLesson(data.levels[0].lessons[0]);
      } else if (activeLesson) {
        const refreshed = data.levels.flatMap((l) => l.lessons).find((ls) => ls.id === activeLesson.id);
        if (refreshed) setActiveLesson(refreshed);
      }
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Unable to load lessons.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCurriculum();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn]);

  // Step player loop driven by selected playback speed
  useEffect(() => {
    if (!isPlaying || !activeLesson?.signSteps?.length) return;
    const ms = Math.round(2800 / playbackSpeed);
    const id = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % activeLesson.signSteps.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [isPlaying, playbackSpeed, activeLesson]);

  const handleComplete = async () => {
    if (!activeLesson) return;
    if (!isSignedIn) {
      setBanner({ tone: 'info', msg: 'Sign in with Google to save lesson completion and earn coins.' });
      return;
    }
    try {
      const res = await api.post<{ coinsAwarded: number }>(`/api/learning/lessons/${activeLesson.id}/complete`);
      setBanner({
        tone: 'success',
        msg: res.coinsAwarded > 0
          ? `Lesson marked completed! You earned ${res.coinsAwarded} coins.`
          : 'Lesson was already completed.',
      });
      await loadCurriculum();
      onProfileRefresh();
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Could not update progress.' });
    }
  };

  const handleSaveOffline = async () => {
    if (!activeLesson) return;
    await saveOfflinePack({
      id: `lesson-${activeLesson.id}`,
      kind: 'lesson',
      title: activeLesson.title,
      titleAr: activeLesson.titleAr,
      summary: activeLesson.summary,
      content: `${activeLesson.explanation}\n\nSteps:\n${activeLesson.signSteps.map((s) => `${s.step}. ${s.cue}`).join('\n')}`,
      sizeKb: 85,
      savedAt: new Date().toISOString(),
    });
    setBanner({ tone: 'success', msg: `"${activeLesson.title}" saved to browser offline storage.` });
  };

  const activeLevel = levels.find((l) => l.id === selectedLevelId) ?? levels[0];
  const currentStep = activeLesson?.signSteps?.[stepIdx];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#193653]">
            {t('Egyptian Sign Language Learning', 'تعلم لغة الإشارة المصرية')}
          </h1>
          <p className="text-sm text-[#4C627A] mt-1">
            Three progressive levels. Pass each level’s final assessment to unlock the next tier.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('assessments')}
          className="rounded-lg border border-[#D5DFEA] bg-white hover:bg-[#E8F1F7] px-4 py-2 text-sm font-semibold text-[#193653] cursor-pointer whitespace-nowrap"
        >
          Go to Assessments →
        </button>
      </div>

      {banner && <FeedbackBanner tone={banner.tone} message={banner.msg} onDismiss={() => setBanner(null)} />}

      {loading ? (
        <SkeletonRows rows={4} />
      ) : (
        <>
          {/* Level Tabs */}
          <div className="grid md:grid-cols-3 gap-4">
            {levels.map((lvl) => {
              const selected = lvl.id === activeLevel?.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => {
                    setSelectedLevelId(lvl.id);
                    setIsPlaying(false);
                    setStepIdx(0);
                    if (lvl.lessons[0]) setActiveLesson(lvl.lessons[0]);
                  }}
                  className={`rounded-xl border p-4 text-start transition-colors cursor-pointer ${
                    selected ? 'border-[#218C83] bg-white' : 'border-[#D5DFEA] bg-white/70 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-display font-bold text-[#193653]">
                      {lang === 'ar' ? lvl.titleAr : lvl.title}
                    </span>
                    {lvl.unlocked ? (
                      <StatusLabel tone={lvl.passedFinal ? 'success' : 'info'} label={lvl.passedFinal ? 'Passed' : 'Unlocked'} />
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4C627A]">
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        Locked
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4C627A] line-clamp-2 mb-3">{lvl.description}</p>
                  <ProgressBar value={lvl.progressPercentage} label={`${lvl.completedCount}/${lvl.totalLessons} lessons`} />
                </button>
              );
            })}
          </div>

          {/* Two-Zone Sandbox Layout: Lesson List + Interactive Lesson Stage */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-2">
              <p className="text-xs font-semibold text-[#4C627A] mb-2">
                {activeLevel?.title} Lessons ({activeLevel?.lessons.length ?? 0})
              </p>
              {(activeLevel?.lessons ?? []).map((ls) => {
                const isSelected = activeLesson?.id === ls.id;
                return (
                  <button
                    key={ls.id}
                    type="button"
                    onClick={() => {
                      setActiveLesson(ls);
                      setStepIdx(0);
                      setIsPlaying(false);
                    }}
                    className={`w-full rounded-xl border p-4 text-start transition-colors cursor-pointer ${
                      isSelected ? 'border-[#218C83] bg-white' : 'border-[#D5DFEA] bg-white hover:bg-[#E8F1F7]/40'
                    }`}
                  >
                    <p className="text-xs text-[#4C627A]">
                      {ls.category} · {ls.durationMinutes} min · +{ls.coinReward} coins
                    </p>
                    <h3 className="text-sm font-bold text-[#193653] mt-1">
                      {lang === 'ar' ? ls.titleAr : ls.title}
                    </h3>
                    <div className="mt-2">
                      <StatusLabel tone={ls.completed ? 'success' : 'neutral'} label={ls.completed ? 'Completed' : 'Ready to learn'} />
                    </div>
                  </button>
                );
              })}
            </div>

            {activeLesson && (
              <div className="lg:col-span-8 rounded-2xl border border-[#D5DFEA] bg-white p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#4C627A]">
                      {activeLesson.category} · {activeLesson.durationMinutes} min · {activeLesson.titleAr}
                    </p>
                    <h2 className="font-display text-xl font-bold text-[#193653] mt-1">
                      {activeLesson.title}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveOffline}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5DFEA] px-3 py-2 text-xs font-semibold text-[#193653] hover:bg-[#E8F1F7] cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Save Offline
                    </button>
                    <button
                      type="button"
                      onClick={handleComplete}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#218C83] hover:bg-[#196f68] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {activeLesson.completed ? 'Completed' : 'Mark Complete'}
                    </button>
                  </div>
                </div>

                {/* Interactive Sign Step Player */}
                <div className="rounded-xl border border-[#D5DFEA] bg-[#F4F6F8] p-5 grid sm:grid-cols-12 gap-5 items-center">
                  <div className="sm:col-span-5 flex flex-col items-center">
                    <SignIllustration gestureKey={currentStep?.gestureKey} size="lg" showLabel isArabic={lang === 'ar'} />
                  </div>
                  <div className="sm:col-span-7 space-y-4">
                    {activeLesson.mediaUrl && (
                      <SafeImage
                        src={activeLesson.mediaUrl}
                        alt={activeLesson.title}
                        className="w-full h-32 object-cover rounded-lg border border-[#D5DFEA]"
                      />
                    )}
                    <div>
                      <p className="text-xs font-semibold text-[#218C83]">
                        Step {(stepIdx % activeLesson.signSteps.length) + 1} of {activeLesson.signSteps.length}
                      </p>
                      <p className="text-sm font-medium text-[#193653] mt-1">
                        {lang === 'ar' ? currentStep?.cueAr : currentStep?.cue}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Player Controls */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-b border-[#E8F1F7] py-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#193653] hover:bg-[#12273c] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {isPlaying ? 'Pause' : 'Play Sequence'}
                    </button>
                    <label className="inline-flex items-center gap-2 text-xs text-[#4C627A] ms-2">
                      <span>Speed</span>
                      <select
                        value={playbackSpeed}
                        onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                        className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs text-[#193653]"
                      >
                        <option value={0.5}>0.5x</option>
                        <option value={0.75}>0.75x</option>
                        <option value={1}>1x</option>
                        <option value={1.5}>1.5x</option>
                        <option value={2}>2x</option>
                      </select>
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowExplanation((s) => !s)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#193653] hover:text-[#218C83] cursor-pointer"
                  >
                    {showExplanation ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showExplanation ? 'Hide Written Explanation' : 'Show Written Explanation'}
                  </button>
                </div>

                {/* Step Selector */}
                <div className="flex flex-wrap gap-2">
                  {activeLesson.signSteps.map((s, idx) => (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => {
                        setStepIdx(idx);
                        setIsPlaying(false);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer border ${
                        idx === stepIdx
                          ? 'bg-[#218C83] text-white border-[#218C83]'
                          : 'bg-white text-[#193653] border-[#D5DFEA] hover:bg-[#E8F1F7]'
                      }`}
                    >
                      Step {s.step}
                    </button>
                  ))}
                </div>

                {showExplanation && (
                  <div className="rounded-xl bg-[#E8F1F7]/60 border border-[#D5DFEA] p-4 space-y-1.5">
                    <p className="text-xs font-semibold text-[#193653]">Written Explanation & Signing Tip</p>
                    <p className="text-sm text-[#193653] leading-relaxed">
                      {lang === 'ar' ? activeLesson.explanationAr : activeLesson.explanation}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
