// FR16 Emotional Well-being, interactive scenarios, professional directory & confidential reports
import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { FeedbackBanner, SafeImage, StatusLabel } from '../../components/ui/Primitives.tsx';
import { MEDIA } from '../../lib/media.ts';

interface WellbeingResource {
  id: number;
  category: string;
  title: string;
  titleAr: string;
  summary: string;
  scenarioPrompt: string | null;
  scenarioChoices: Array<{ label: string; outcome: string }> | null;
  accessibilityInfo: string;
  mediaUrl: string | null;
}

interface Professional {
  id: number;
  name: string;
  title: string;
  specialty: string;
  languages: string[];
  sessionMode: string;
  availabilitySummary: string;
}

export const WellbeingHub: React.FC<{ isSignedIn: boolean }> = ({ isSignedIn }) => {
  const [resources, setResources] = useState<WellbeingResource[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [chosenOutcome, setChosenOutcome] = useState<Record<number, string>>({});
  const [reportReason, setReportReason] = useState('');
  const [reportType, setReportType] = useState<'bullying' | 'harassment'>('bullying');
  const [banner, setBanner] = useState<{ tone: 'success' | 'error' | 'info'; msg: string } | null>(null);

  useEffect(() => {
    api.get<{ resources: WellbeingResource[]; professionals: Professional[] }>('/api/wellbeing')
      .then((d) => {
        setResources(d.resources);
        setProfessionals(d.professionals);
      })
      .catch(() => {});
  }, []);

  const submitConfidentialReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      setBanner({ tone: 'info', msg: 'Please sign in to submit a confidential support report.' });
      return;
    }
    try {
      await api.post('/api/reports', {
        targetType: reportType,
        targetId: 0,
        reason: reportReason,
        isConfidential: true,
      });
      setReportReason('');
      setBanner({ tone: 'success', msg: 'Your confidential report was recorded securely for authorized moderators only.' });
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Unable to submit report.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 rounded-2xl border border-[#D5DFEA] bg-white p-6 flex flex-col justify-center">
          <h1 className="font-display text-2xl font-bold text-[#193653]">Emotional Well-being & Safe Inclusion</h1>
          <p className="text-sm text-[#4C627A] mt-2 max-w-2xl">
            Self-confidence resources, bullying prevention scenarios, accessible mental health professionals, and confidential reporting channels.
          </p>
        </div>
        <div className="lg:col-span-4 rounded-2xl border border-[#D5DFEA] overflow-hidden bg-white">
          <SafeImage src={MEDIA.wellbeingArt} alt="Supportive hands illustration" className="w-full h-36 object-cover" />
        </div>
      </div>

      {banner && <FeedbackBanner tone={banner.tone} message={banner.msg} onDismiss={() => setBanner(null)} />}

      {/* Interactive Guides & Scenarios */}
      <div className="grid md:grid-cols-2 gap-4">
        {resources.map((r) => (
          <div key={r.id} className="rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3">
            <p className="text-xs text-[#218C83] font-semibold">{r.category} · {r.titleAr}</p>
            <h2 className="font-display text-lg font-bold text-[#193653]">{r.title}</h2>
            <p className="text-sm text-[#4C627A] leading-relaxed">{r.summary}</p>
            <p className="text-xs text-[#64748B]">{r.accessibilityInfo}</p>
            {r.scenarioPrompt && r.scenarioChoices && (
              <div className="border-t border-[#E8F1F7] pt-3 space-y-2">
                <p className="text-xs font-semibold text-[#193653]">Practice Scenario: {r.scenarioPrompt}</p>
                <div className="space-y-1.5">
                  {r.scenarioChoices.map((ch) => (
                    <button
                      key={ch.label}
                      type="button"
                      onClick={() => setChosenOutcome({ ...chosenOutcome, [r.id]: ch.outcome })}
                      className="w-full text-start rounded-lg border border-[#D5DFEA] bg-[#F4F6F8] hover:border-[#218C83] px-3 py-2 text-xs text-[#193653] cursor-pointer"
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
                {chosenOutcome[r.id] && (
                  <p className="text-xs text-[#15803D] font-medium pt-1">{chosenOutcome[r.id]}</p>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Professionals + Confidential Report */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#193653]">Professional Support Directory</h2>
          <div className="divide-y divide-[#E8F1F7]">
            {professionals.map((p) => (
              <div key={p.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-[#193653]">{p.name}</h3>
                  <StatusLabel tone="info" label={p.sessionMode} />
                </div>
                <p className="text-xs font-medium text-[#218C83]">{p.title}</p>
                <p className="text-sm text-[#4C627A]">{p.specialty}</p>
                <p className="text-xs text-[#64748B]">{p.languages.join(', ')} · {p.availabilitySummary}</p>
              </div>
            ))}
          </div>
        </section>

        <form onSubmit={submitConfidentialReport} className="lg:col-span-5 rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3 h-fit">
          <h2 className="font-display text-base font-bold text-[#193653] inline-flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#B91C1C]" /> Confidential Bullying / Harassment Report
          </h2>
          <p className="text-xs text-[#4C627A]">Visible exclusively to authorized administrators and safety coordinators.</p>
          <select value={reportType} onChange={(e) => setReportType(e.target.value as 'bullying' | 'harassment')} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
            <option value="bullying">Bullying / Exclusion</option>
            <option value="harassment">Harassment / Unsafe Conduct</option>
          </select>
          <textarea
            required
            rows={4}
            minLength={6}
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Describe what happened, date/time if known, and how we can support you..."
            className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
          />
          <button type="submit" className="w-full rounded-lg bg-[#193653] hover:bg-[#12273c] py-2.5 text-sm font-semibold text-white cursor-pointer">
            Submit Confidential Report
          </button>
        </form>
      </div>
    </div>
  );
};
