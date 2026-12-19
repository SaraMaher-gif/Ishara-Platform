// FR5 Auto-Graded Quizzes & Level Unlocks + FR6 Four Interactive Mini-Games (including honest AI Camera Game)
import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, RotateCcw, StopCircle } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { SignIllustration } from '../../components/ui/SignIllustration.tsx';
import { FeedbackBanner, StatusLabel } from '../../components/ui/Primitives.tsx';

interface QuizQuestion {
  id: number;
  prompt: string;
  promptAr: string;
  type: string;
  gestureKey: string | null;
  options: string[];
  topicTag: string;
}

interface QuizItem {
  id: number;
  title: string;
  titleAr: string;
  kind: string;
  passPercentage: number;
  coinReward: number;
  levelTitle: string;
  questions: QuizQuestion[];
  bestAttempt: { percentage: number; passed: boolean } | null;
}

const FINGERSPELL_WORDS = [
  { word: 'SALAM', letters: ['S', 'A', 'L', 'A', 'M'] },
  { word: 'HELP', letters: ['H', 'E', 'L', 'P'] },
  { word: 'BOOK', letters: ['B', 'O', 'O', 'K'] },
];

const SIGN_GAME_ITEMS = [
  { term: 'Salam (Hello)', key: 'wave' },
  { term: 'Thank You', key: 'thanks' },
  { term: 'Help', key: 'help' },
  { term: 'Doctor', key: 'medical' },
  { term: 'Family', key: 'family' },
  { term: 'Book', key: 'book' },
];

export const QuizzesGames: React.FC<{
  isSignedIn: boolean;
  onProfileRefresh: () => void;
}> = ({ isSignedIn, onProfileRefresh }) => {
  const [tab, setTab] = useState<'quizzes' | 'fingerspelling' | 'sign_to_meaning' | 'meaning_to_sign' | 'ai_camera'>('quizzes');
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<QuizItem | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [banner, setBanner] = useState<{ tone: 'success' | 'error' | 'info'; msg: string } | null>(null);

  // Fingerspelling game state
  const [wordIdx, setWordIdx] = useState(0);
  const [shuffled, setShuffled] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);

  // Sign-to-Meaning & Meaning-to-Sign state
  const [roundIdx, setRoundIdx] = useState(0);
  const [gameScore, setGameScore] = useState(0);
  const [gameFeedback, setGameFeedback] = useState<string | null>(null);

  // Camera AI Sign Recognition state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camActive, setCamActive] = useState(false);
  const [targetWord, setTargetWord] = useState('Salam (Hello)');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiResult, setAiResult] = useState<{
    configured: boolean;
    provider: string;
    disclaimer: string;
    observedGesture: string;
    suggestedMeaning: string;
    guidanceFeedback: string;
    confidenceLabel: string;
  } | null>(null);

  const loadQuizzes = async () => {
    try {
      const data = await api.get<{ quizzes: QuizItem[] }>('/api/assessments/quizzes');
      setQuizzes(data.quizzes);
    } catch {
      // handled quietly
    }
  };

  useEffect(() => {
    loadQuizzes();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [isSignedIn]);

  useEffect(() => {
    const target = FINGERSPELL_WORDS[wordIdx % FINGERSPELL_WORDS.length];
    const pool = [...target.letters].sort((a, b) => a.localeCompare(b));
    setShuffled(pool);
    setPicked([]);
  }, [wordIdx]);

  const submitQuiz = async () => {
    if (!activeQuiz) return;
    if (!isSignedIn) {
      setBanner({ tone: 'info', msg: 'Please sign in to submit quizzes and unlock levels.' });
      return;
    }
    const payload = activeQuiz.questions.map((q) => ({
      questionId: q.id,
      selectedIndex: answers[q.id] ?? 0,
    }));
    try {
      const res = await api.post<{
        attempt: { score: number; totalQuestions: number; percentage: number; passed: boolean; weakTopics: string[] };
        coinsAwarded: number;
        unlockedNextLevel: boolean;
      }>(`/api/assessments/quizzes/${activeQuiz.id}/submit`, { answers: payload });
      setBanner({
        tone: res.attempt.passed ? 'success' : 'info',
        msg: res.attempt.passed
          ? `Passed with ${res.attempt.percentage}% (${res.attempt.score}/${res.attempt.totalQuestions})! Earned ${res.coinsAwarded} coins.${res.unlockedNextLevel ? ' Next learning level unlocked!' : ''}`
          : `Scored ${res.attempt.percentage}%. Review topics: ${res.attempt.weakTopics.join(', ') || 'Core signs'}.`,
      });
      setActiveQuiz(null);
      setAnswers({});
      loadQuizzes();
      onProfileRefresh();
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Quiz submission failed.' });
    }
  };

  const recordGameScore = async (gameType: 'fingerspelling' | 'sign_to_meaning' | 'meaning_to_sign', score: number, maxScore: number, feedback: string) => {
    if (!isSignedIn) return;
    try {
      await api.post('/api/assessments/games', { gameType, score, maxScore, feedback });
      onProfileRefresh();
    } catch {
      // silent
    }
  };

  const currentTarget = FINGERSPELL_WORDS[wordIdx % FINGERSPELL_WORDS.length];
  const checkFingerspell = async () => {
    const attempt = picked.join('');
    if (attempt === currentTarget.word) {
      setGameFeedback(`Correct! You spelled ${currentTarget.word}.`);
      await recordGameScore('fingerspelling', 100, 100, `Spelled ${currentTarget.word}`);
    } else {
      setGameFeedback(`You arranged "${attempt}". Target word is "${currentTarget.word}". Try again!`);
    }
  };

  const activeSignTarget = SIGN_GAME_ITEMS[roundIdx % SIGN_GAME_ITEMS.length];
  const signOptions = SIGN_GAME_ITEMS.slice(0, 4).includes(activeSignTarget)
    ? SIGN_GAME_ITEMS.slice(0, 4)
    : [activeSignTarget, ...SIGN_GAME_ITEMS.slice(0, 3)];

  const handlePickGame = async (chosenKey: string, mode: 'sign_to_meaning' | 'meaning_to_sign') => {
    const correct = chosenKey === activeSignTarget.key;
    const nextScore = correct ? gameScore + 1 : gameScore;
    setGameScore(nextScore);
    setGameFeedback(
      correct
        ? `Correct! "${activeSignTarget.term}" matched.`
        : `Not quite — that sign belongs to another term. Try the next round!`,
    );
    if (correct) {
      await recordGameScore(mode, 1, 1, `Matched ${activeSignTarget.term}`);
    }
    setRoundIdx((r) => r + 1);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCamActive(true);
      setBanner(null);
    } catch {
      setBanner({ tone: 'error', msg: 'Camera permission was denied or no camera device is available.' });
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamActive(false);
  };

  const captureAndEvaluate = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    setAiBusy(true);
    setAiResult(null);
    try {
      const canvas = canvasRef.current;
      canvas.width = 480;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      const res = await api.post<{ result: typeof aiResult }>('/api/communication/translate', {
        direction: 'sign_to_text',
        imageBase64: dataUrl,
        mimeType: 'image/jpeg',
        targetWord,
      });
      setAiResult(res.result);
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Unable to evaluate camera frame.' });
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#193653]">Quizzes & Interactive Games</h1>
        <p className="text-sm text-[#4C627A] mt-1">
          Server-graded assessments unlock learning levels. Practice anytime with four interactive ESL mini-games.
        </p>
      </div>

      {banner && <FeedbackBanner tone={banner.tone} message={banner.msg} onDismiss={() => setBanner(null)} />}

      {/* Segmented Navigation */}
      <div className="flex items-center gap-1 p-1 bg-[#E8F1F7] rounded-xl overflow-x-auto">
        {[
          { id: 'quizzes', label: 'Quizzes & Finals' },
          { id: 'fingerspelling', label: 'Fingerspelling' },
          { id: 'sign_to_meaning', label: 'Sign → Meaning' },
          { id: 'meaning_to_sign', label: 'Meaning → Sign' },
          { id: 'ai_camera', label: 'AI Camera Practice' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id as typeof tab);
              setGameFeedback(null);
            }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              tab === item.id ? 'bg-white text-[#193653] shadow-sm' : 'text-[#4C627A] hover:text-[#193653]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'quizzes' && (
        activeQuiz ? (
          <div className="rounded-2xl border border-[#D5DFEA] bg-white p-6 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#4C627A]">{activeQuiz.levelTitle} · Pass mark {activeQuiz.passPercentage}%</p>
                <h2 className="font-display text-xl font-bold text-[#193653]">{activeQuiz.title}</h2>
              </div>
              <button type="button" onClick={() => setActiveQuiz(null)} className="text-xs font-semibold text-[#4C627A] hover:text-[#193653] cursor-pointer">
                Back to list
              </button>
            </div>
            <div className="space-y-6">
              {activeQuiz.questions.map((q, idx) => (
                <div key={q.id} className="border-t border-[#E8F1F7] pt-5 first:border-t-0 first:pt-0 space-y-3">
                  <p className="text-sm font-bold text-[#193653]">
                    {idx + 1}. {q.prompt}
                  </p>
                  <p className="text-xs text-[#4C627A] font-arabic">{q.promptAr}</p>
                  {q.gestureKey && (
                    <div className="py-1">
                      <SignIllustration gestureKey={q.gestureKey} size="sm" />
                    </div>
                  )}
                  <div className="grid sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => {
                      const chosen = answers[q.id] === optIdx;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswers({ ...answers, [q.id]: optIdx })}
                          className={`rounded-lg border px-4 py-2.5 text-sm text-start cursor-pointer transition-colors ${
                            chosen
                              ? 'border-[#218C83] bg-[#218C83]/10 font-semibold text-[#193653]'
                              : 'border-[#D5DFEA] bg-white text-[#193653] hover:bg-[#F4F6F8]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={submitQuiz}
              className="inline-flex items-center gap-2 rounded-lg bg-[#218C83] hover:bg-[#196f68] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Submit Quiz for Grading
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-4">
            {quizzes.map((qz) => (
              <div key={qz.id} className="rounded-xl border border-[#D5DFEA] bg-white p-5 flex flex-col gap-3">
                <div>
                  <p className="text-xs text-[#4C627A]">
                    {qz.levelTitle} · {qz.kind === 'final' ? 'Final Assessment' : 'Lesson Quiz'} · +{qz.coinReward} coins
                  </p>
                  <h3 className="font-display text-base font-bold text-[#193653] mt-1">{qz.title}</h3>
                  <p className="text-xs text-[#4C627A] mt-1">{qz.questions.length} questions · Pass {qz.passPercentage}%</p>
                </div>
                {qz.bestAttempt && (
                  <StatusLabel
                    tone={qz.bestAttempt.passed ? 'success' : 'warning'}
                    label={`Best: ${qz.bestAttempt.percentage}%`}
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveQuiz(qz);
                    setAnswers({});
                  }}
                  className="mt-auto rounded-lg bg-[#193653] hover:bg-[#12273c] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Start Quiz
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'fingerspelling' && (
        <div className="rounded-2xl border border-[#D5DFEA] bg-white p-6 space-y-5 max-w-2xl">
          <h2 className="font-display text-lg font-bold text-[#193653]">Fingerspelling Word Builder</h2>
          <p className="text-sm text-[#4C627A]">Tap the letters in order to spell: <strong className="text-[#193653]">{currentTarget.word}</strong></p>
          <div className="min-h-[52px] rounded-xl border border-dashed border-[#218C83] bg-[#F4F6F8] p-3 flex items-center gap-2">
            {picked.length === 0 ? (
              <span className="text-xs text-[#4C627A]">Selected letters appear here...</span>
            ) : (
              picked.map((l, i) => (
                <span key={i} className="w-10 h-10 rounded-lg bg-[#193653] text-white font-mono-num font-bold flex items-center justify-center">
                  {l}
                </span>
              ))
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {shuffled.map((l, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setPicked((p) => [...p, l])}
                className="w-12 h-12 rounded-xl border border-[#D5DFEA] bg-white hover:border-[#218C83] font-mono-num font-bold text-[#193653] cursor-pointer"
              >
                {l}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={checkFingerspell} className="rounded-lg bg-[#218C83] px-4 py-2 text-sm font-semibold text-white cursor-pointer">
              Check Word
            </button>
            <button type="button" onClick={() => setPicked([])} className="inline-flex items-center gap-1 rounded-lg border border-[#D5DFEA] px-4 py-2 text-sm font-semibold text-[#193653] cursor-pointer">
              <RotateCcw className="w-4 h-4" /> Clear
            </button>
            <button type="button" onClick={() => { setWordIdx((w) => w + 1); setGameFeedback(null); }} className="rounded-lg border border-[#D5DFEA] px-4 py-2 text-sm font-semibold text-[#193653] cursor-pointer">
              Next Word
            </button>
          </div>
          {gameFeedback && <FeedbackBanner tone="info" message={gameFeedback} />}
        </div>
      )}

      {tab === 'sign_to_meaning' && (
        <div className="rounded-2xl border border-[#D5DFEA] bg-white p-6 space-y-5 max-w-2xl">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#193653]">Sign → Meaning Game</h2>
            <span className="font-mono-num text-sm font-semibold text-[#218C83]">Score: {gameScore}</span>
          </div>
          <div className="flex justify-center py-4">
            <SignIllustration gestureKey={activeSignTarget.key} size="lg" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {signOptions.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => handlePickGame(opt.key, 'sign_to_meaning')}
                className="rounded-xl border border-[#D5DFEA] hover:border-[#218C83] bg-[#F4F6F8] px-4 py-3 text-sm font-semibold text-[#193653] cursor-pointer"
              >
                {opt.term}
              </button>
            ))}
          </div>
          {gameFeedback && <FeedbackBanner tone="info" message={gameFeedback} />}
        </div>
      )}

      {tab === 'meaning_to_sign' && (
        <div className="rounded-2xl border border-[#D5DFEA] bg-white p-6 space-y-5 max-w-2xl">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#193653]">Meaning → Sign Game</h2>
            <span className="font-mono-num text-sm font-semibold text-[#218C83]">Score: {gameScore}</span>
          </div>
          <p className="text-center text-base font-bold text-[#193653] bg-[#E8F1F7] rounded-xl py-3">
            Select the sign for: {activeSignTarget.term}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {signOptions.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => handlePickGame(opt.key, 'meaning_to_sign')}
                className="rounded-xl border border-[#D5DFEA] hover:border-[#218C83] bg-white p-4 flex justify-center cursor-pointer"
              >
                <SignIllustration gestureKey={opt.key} size="sm" />
              </button>
            ))}
          </div>
          {gameFeedback && <FeedbackBanner tone="info" message={gameFeedback} />}
        </div>
      )}

      {tab === 'ai_camera' && (
        <div className="rounded-2xl border border-[#D5DFEA] bg-white p-6 space-y-5 max-w-3xl">
          <div>
            <h2 className="font-display text-lg font-bold text-[#193653]">Camera AI Sign Recognition Practice</h2>
            <p className="text-sm text-[#4C627A] mt-1">
              Uses your camera frame through the backend <code className="font-mono-num text-xs">ISignRecognitionService</code> adapter.
              Honest notice: general multimodal models are experimental and <strong>not</strong> certified Egyptian Sign Language classifiers—no random scores are ever simulated.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-[#193653]">
              Practice Target:
              <select
                value={targetWord}
                onChange={(e) => setTargetWord(e.target.value)}
                className="ms-2 rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-sm bg-white"
              >
                {SIGN_GAME_ITEMS.map((s) => (
                  <option key={s.key} value={s.term}>{s.term}</option>
                ))}
              </select>
            </label>
            {!camActive ? (
              <button type="button" onClick={startCamera} className="inline-flex items-center gap-2 rounded-lg bg-[#193653] px-4 py-2 text-sm font-semibold text-white cursor-pointer">
                <Camera className="w-4 h-4" /> Enable Camera
              </button>
            ) : (
              <>
                <button type="button" disabled={aiBusy} onClick={captureAndEvaluate} className="rounded-lg bg-[#218C83] disabled:opacity-60 px-4 py-2 text-sm font-semibold text-white cursor-pointer">
                  {aiBusy ? 'Analyzing frame...' : 'Capture & Analyze Frame'}
                </button>
                <button type="button" onClick={stopCamera} className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5DFEA] px-4 py-2 text-sm font-semibold text-[#193653] cursor-pointer">
                  <StopCircle className="w-4 h-4" /> Stop Camera
                </button>
              </>
            )}
          </div>
          <div className="rounded-xl overflow-hidden border border-[#D5DFEA] bg-[#193653]/5 aspect-video flex items-center justify-center">
            <video ref={videoRef} autoPlay playsInline muted className={camActive ? 'w-full h-full object-cover' : 'hidden'} />
            {!camActive && <p className="text-sm text-[#4C627A]">Camera preview appears here after granting permission.</p>}
            <canvas ref={canvasRef} className="hidden" />
          </div>
          {aiResult && (
            <div className="rounded-xl border border-[#D5DFEA] bg-[#E8F1F7]/60 p-4 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#193653]">{aiResult.provider}</span>
                <StatusLabel tone={aiResult.configured ? 'info' : 'warning'} label={aiResult.confidenceLabel} />
              </div>
              <p className="text-xs text-[#4C627A]">{aiResult.disclaimer}</p>
              <p><strong>Observed:</strong> {aiResult.observedGesture}</p>
              <p><strong>Estimate:</strong> {aiResult.suggestedMeaning}</p>
              <p><strong>Feedback:</strong> {aiResult.guidanceFeedback}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
