// FR2 Sign Language Dictionary + FR3 Daily Sign History + FR22 Sign Contributions
import React, { useEffect, useState } from 'react';
import { Heart, Plus, Search } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { useI18n } from '../../lib/i18n.tsx';
import { SignIllustration } from '../../components/ui/SignIllustration.tsx';
import { EmptyState, FeedbackBanner, Modal, SkeletonRows, StatusLabel } from '../../components/ui/Primitives.tsx';

interface SignEntry {
  id: number;
  term: string;
  termAr: string;
  category: string;
  description: string;
  descriptionAr: string;
  handshapeGuide: string;
  gestureKey: string;
  difficulty: string;
  isFavorite: boolean;
}

interface DailySignRow {
  id: number;
  featuredDate: string;
  tip: string;
  tipAr: string;
  sign: SignEntry;
}

interface ContributionRow {
  id: number;
  term: string;
  termAr: string;
  category: string;
  status: string;
  reviewNote: string | null;
  createdAt: string;
}

const CATEGORIES = ['All', 'Greetings', 'Emergency', 'Family', 'Education', 'Communication', 'Career', 'Grammar', 'Alphabet', 'Numbers', 'Daily'];

export const DictionaryHub: React.FC<{ isSignedIn: boolean }> = ({ isSignedIn }) => {
  const { lang, t } = useI18n();
  const [signs, setSigns] = useState<SignEntry[]>([]);
  const [dailyHistory, setDailyHistory] = useState<DailySignRow[]>([]);
  const [contributions, setContributions] = useState<ContributionRow[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeSign, setActiveSign] = useState<SignEntry | null>(null);
  const [showContribute, setShowContribute] = useState(false);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error' | 'info'; msg: string } | null>(null);

  const [form, setForm] = useState({ term: '', termAr: '', category: 'Daily', description: '', handshapeGuide: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('q', q.trim());
      if (category !== 'All') qs.set('category', category);
      if (favoritesOnly) qs.set('favorites', 'true');
      const data = await api.get<{ signs: SignEntry[]; dailyHistory: DailySignRow[] }>(`/api/dictionary?${qs}`);
      setSigns(data.signs);
      setDailyHistory(data.dailyHistory);
      if (isSignedIn) {
        const mine = await api.get<{ contributions: ContributionRow[] }>('/api/dictionary/contributions/mine');
        setContributions(mine.contributions);
      }
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Unable to search dictionary.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, favoritesOnly, isSignedIn]);

  const toggleFav = async (sign: SignEntry) => {
    if (!isSignedIn) {
      setBanner({ tone: 'info', msg: 'Please sign in to save favorite signs.' });
      return;
    }
    try {
      const res = await api.post<{ isFavorite: boolean }>(`/api/dictionary/${sign.id}/favorite`);
      setSigns((prev) => prev.map((s) => (s.id === sign.id ? { ...s, isFavorite: res.isFavorite } : s)));
      if (activeSign?.id === sign.id) setActiveSign({ ...activeSign, isFavorite: res.isFavorite });
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Failed to update favorite.' });
    }
  };

  const handleSubmitContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      setBanner({ tone: 'info', msg: 'Please sign in to contribute a new sign entry.' });
      return;
    }
    try {
      await api.post('/api/dictionary/contributions', form);
      setForm({ term: '', termAr: '', category: 'Daily', description: '', handshapeGuide: '' });
      setShowContribute(false);
      setBanner({ tone: 'success', msg: 'Sign contribution submitted! It remains Pending until approved by an Administrator.' });
      loadData();
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Submission failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#193653]">
            {t('Sign Language Dictionary', 'قاموس لغة الإشارة')}
          </h1>
          <p className="text-sm text-[#4C627A] mt-1">
            Search approved Egyptian Sign Language entries, save favorites, and contribute new signs for review.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowContribute(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#218C83] hover:bg-[#196f68] px-4 py-2 text-sm font-semibold text-white cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Contribute Sign
        </button>
      </div>

      {banner && <FeedbackBanner tone={banner.tone} message={banner.msg} onDismiss={() => setBanner(null)} />}

      {/* Daily Sign & Archive */}
      {dailyHistory.length > 0 && (
        <section className="rounded-xl border border-[#D5DFEA] bg-white p-5">
          <p className="text-xs font-semibold text-[#218C83] mb-3">{t('Daily Sign & History', 'إشارة اليوم والأرشيف')}</p>
          <div className="grid md:grid-cols-3 gap-4">
            {dailyHistory.slice(0, 3).map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setActiveSign(entry.sign)}
                className="flex items-center gap-3 text-start rounded-lg border border-[#E8F1F7] bg-[#F4F6F8]/60 hover:border-[#218C83] p-3 cursor-pointer"
              >
                <SignIllustration gestureKey={entry.sign.gestureKey} size="sm" />
                <div className="min-w-0">
                  <p className="text-[11px] font-mono-num text-[#4C627A]">{entry.featuredDate}</p>
                  <p className="text-sm font-bold text-[#193653] truncate">{entry.sign.term}</p>
                  <p className="text-xs text-[#4C627A] line-clamp-1">{lang === 'ar' ? entry.tipAr : entry.tip}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Search & Filter Toolbar */}
      <div className="rounded-xl border border-[#D5DFEA] bg-white p-4 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadData();
          }}
          className="flex flex-wrap gap-3"
        >
          <div className="flex-1 min-w-[220px] relative">
            <Search className="w-4 h-4 text-[#64748B] absolute start-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search signs in English or Arabic..."
              aria-label="Search signs"
              className="w-full rounded-lg border border-[#CBD5E1] ps-9 pe-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-lg bg-[#193653] px-4 py-2 text-sm font-semibold text-white cursor-pointer">
            Search
          </button>
          <button
            type="button"
            onClick={() => setFavoritesOnly((f) => !f)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-semibold cursor-pointer ${
              favoritesOnly ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]' : 'border-[#D5DFEA] bg-white text-[#193653]'
            }`}
          >
            <Heart className="w-4 h-4" fill={favoritesOnly ? 'currentColor' : 'none'} />
            Favorites
          </button>
        </form>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                category === cat ? 'bg-[#218C83] text-white' : 'bg-[#F4F6F8] text-[#4C627A] hover:text-[#193653]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <SkeletonRows rows={3} />
      ) : signs.length === 0 ? (
        <EmptyState
          title="No signs matched your filter"
          description="Try another keyword, clear your category filter, or contribute this sign to our review queue."
          actionLabel="Clear Filters"
          onAction={() => {
            setQ('');
            setCategory('All');
            setFavoritesOnly(false);
          }}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {signs.map((s) => (
            <div key={s.id} className="rounded-xl border border-[#D5DFEA] bg-white p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <button type="button" onClick={() => setActiveSign(s)} className="cursor-pointer">
                  <SignIllustration gestureKey={s.gestureKey} size="sm" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleFav(s)}
                  aria-label={s.isFavorite ? `Remove ${s.term} from favorites` : `Save ${s.term} to favorites`}
                  className={`p-2 rounded-lg border cursor-pointer ${
                    s.isFavorite ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]' : 'border-[#D5DFEA] text-[#4C627A] hover:text-[#193653]'
                  }`}
                >
                  <Heart className="w-4 h-4" fill={s.isFavorite ? 'currentColor' : 'none'} />
                </button>
              </div>
              <div>
                <p className="text-xs text-[#4C627A]">{s.category} · {s.difficulty}</p>
                <h3 className="font-display text-base font-bold text-[#193653] mt-0.5">{s.term}</h3>
                <p className="text-xs text-[#218C83] font-arabic">{s.termAr}</p>
                <p className="text-sm text-[#4C627A] mt-2 line-clamp-2">{lang === 'ar' ? s.descriptionAr : s.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSign(s)}
                className="mt-auto text-xs font-semibold text-[#193653] hover:text-[#218C83] text-start cursor-pointer"
              >
                View handshape guide →
              </button>
            </div>
          ))}
        </div>
      )}

      {/* My Contributions */}
      {isSignedIn && contributions.length > 0 && (
        <section className="rounded-xl border border-[#D5DFEA] bg-white p-5">
          <h2 className="font-display text-base font-bold text-[#193653] mb-3">My Sign Contributions</h2>
          <div className="divide-y divide-[#E8F1F7]">
            {contributions.map((c) => (
              <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-semibold text-[#193653]">{c.term}</span>
                  <span className="text-[#4C627A]"> · {c.termAr} · {c.category}</span>
                  {c.reviewNote && <p className="text-xs text-[#4C627A] mt-0.5">Note: {c.reviewNote}</p>}
                </div>
                <StatusLabel
                  tone={c.status === 'approved' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'}
                  label={c.status === 'approved' ? 'Approved' : c.status === 'rejected' ? 'Rejected' : 'Pending Review'}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Sign Details Modal */}
      <Modal open={!!activeSign} title={activeSign?.term || ''} onClose={() => setActiveSign(null)}>
        {activeSign && (
          <div className="space-y-4">
            <div className="flex justify-center py-2">
              <SignIllustration gestureKey={activeSign.gestureKey} size="lg" showLabel isArabic={lang === 'ar'} />
            </div>
            <p className="text-sm font-arabic text-[#218C83] text-center font-semibold">{activeSign.termAr}</p>
            <p className="text-sm text-[#193653] leading-relaxed">{activeSign.description}</p>
            <div className="rounded-lg bg-[#E8F1F7] p-3 text-sm text-[#193653]">
              <p className="text-xs font-semibold mb-1">Handshape & Movement Guide</p>
              <p>{activeSign.handshapeGuide}</p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => toggleFav(activeSign)}
                className="rounded-lg border border-[#D5DFEA] px-4 py-2 text-sm font-semibold text-[#193653] cursor-pointer"
              >
                {activeSign.isFavorite ? 'Remove Favorite' : 'Save Favorite'}
              </button>
              <button
                type="button"
                onClick={() => setActiveSign(null)}
                className="rounded-lg bg-[#193653] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Contribute Sign Modal */}
      <Modal open={showContribute} title="Contribute a New ESL Sign" onClose={() => setShowContribute(false)}>
        <form onSubmit={handleSubmitContribution} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="font-semibold text-[#193653]">English Term</span>
              <input required value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
            </label>
            <label className="block text-sm">
              <span className="font-semibold text-[#193653]">Arabic Term</span>
              <input required value={form.termAr} onChange={(e) => setForm({ ...form, termAr: e.target.value })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-semibold text-[#193653]">Category</span>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
              {CATEGORIES.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-semibold text-[#193653]">Meaning & Usage Description</span>
            <textarea required rows={3} minLength={10} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          </label>
          <label className="block text-sm">
            <span className="font-semibold text-[#193653]">Handshape & Movement Instructions</span>
            <textarea required rows={2} minLength={5} value={form.handshapeGuide} onChange={(e) => setForm({ ...form, handshapeGuide: e.target.value })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          </label>
          <p className="text-xs text-[#4C627A]">Submitted entries remain Pending until reviewed by an Administrator.</p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowContribute(false)} className="rounded-lg border border-[#D5DFEA] px-4 py-2 text-sm font-semibold text-[#193653] cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#218C83] px-4 py-2 text-sm font-semibold text-white cursor-pointer">Submit for Review</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
