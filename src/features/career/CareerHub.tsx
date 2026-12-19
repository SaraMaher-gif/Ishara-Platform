// FR23 Career Development + FR24 Employment Opportunities
import React, { useEffect, useState } from 'react';
import { Bookmark, CheckCircle2, Search } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { FeedbackBanner, Modal, ProgressBar, SafeImage, StatusLabel } from '../../components/ui/Primitives.tsx';
import { MEDIA } from '../../lib/media.ts';

interface CareerLesson {
  id: number;
  pathName: string;
  title: string;
  titleAr: string;
  summary: string;
  workplaceScenario: string;
  interviewTips: string[];
  coinReward: number;
  completed: boolean;
}

interface JobItem {
  id: number;
  title: string;
  company: string;
  location: string;
  workMode: string;
  skills: string[];
  description: string;
  responsibilities: string;
  qualifications: string;
  deadline: string;
  saved: boolean;
  applied: boolean;
}

interface AppRow {
  id: number;
  jobTitle: string;
  company: string;
  status: string;
  appliedAt: string;
}

export const CareerHub: React.FC<{ isSignedIn: boolean; onProfileRefresh: () => void }> = ({ isSignedIn, onProfileRefresh }) => {
  const [tab, setTab] = useState<'jobs' | 'paths' | 'applications'>('jobs');
  const [lessons, setLessons] = useState<CareerLesson[]>([]);
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [apps, setApps] = useState<AppRow[]>([]);
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('All');
  const [applyJob, setApplyJob] = useState<JobItem | null>(null);
  const [coverNote, setCoverNote] = useState('');
  const [accessibilityRequest, setAccessibilityRequest] = useState('Live captions during video interview');
  const [banner, setBanner] = useState<{ tone: 'success' | 'error' | 'info'; msg: string } | null>(null);

  const load = async () => {
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('q', q.trim());
      if (location !== 'All') qs.set('location', location);
      const data = await api.get<{ lessons: CareerLesson[]; jobs: JobItem[]; applications: AppRow[] }>(`/api/career?${qs}`);
      setLessons(data.lessons);
      setJobs(data.jobs);
      setApps(data.applications);
    } catch {
      // handled
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location, isSignedIn]);

  const completeLesson = async (id: number) => {
    if (!isSignedIn) {
      setBanner({ tone: 'info', msg: 'Please sign in to track career progress.' });
      return;
    }
    const res = await api.post<{ coinsAwarded: number }>(`/api/career/lessons/${id}/complete`);
    setBanner({ tone: 'success', msg: res.coinsAwarded > 0 ? `Completed! Earned ${res.coinsAwarded} coins.` : 'Already completed.' });
    load();
    onProfileRefresh();
  };

  const toggleSave = async (job: JobItem) => {
    if (!isSignedIn) {
      setBanner({ tone: 'info', msg: 'Please sign in to bookmark jobs.' });
      return;
    }
    await api.post(`/api/career/jobs/${job.id}/save`);
    load();
  };

  const submitApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyJob) return;
    try {
      await api.post(`/api/career/jobs/${applyJob.id}/apply`, { coverNote, accessibilityRequest });
      setApplyJob(null);
      setCoverNote('');
      setBanner({ tone: 'success', msg: `Application submitted for ${applyJob.title}.` });
      load();
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Application failed.' });
    }
  };

  const careerPct = lessons.length ? Math.round((lessons.filter((l) => l.completed).length / lessons.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#D5DFEA] bg-white overflow-hidden grid md:grid-cols-12">
        <div className="md:col-span-7 p-6 flex flex-col justify-center">
          <h1 className="font-display text-2xl font-bold text-[#193653]">Career Development & Inclusive Jobs</h1>
          <p className="text-sm text-[#4C627A] mt-2">Prepare for interviews, complete workplace readiness modules, and apply to accessible roles across Egypt.</p>
          <div className="mt-4 max-w-xs">
            <ProgressBar value={careerPct} label="Career Path Progress" />
          </div>
        </div>
        <div className="md:col-span-5">
          <SafeImage src={MEDIA.careerWorkshop} alt="Inclusive career preparation workshop" className="w-full h-40 md:h-full object-cover" />
        </div>
      </div>

      {banner && <FeedbackBanner tone={banner.tone} message={banner.msg} onDismiss={() => setBanner(null)} />}

      <div className="flex items-center gap-1 p-1 bg-[#E8F1F7] rounded-xl w-fit">
        {[
          { id: 'jobs', label: `Job Opportunities (${jobs.length})` },
          { id: 'paths', label: 'Career Lessons' },
          { id: 'applications', label: `My Applications (${apps.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
              tab === t.id ? 'bg-white text-[#193653] shadow-sm' : 'text-[#4C627A]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'jobs' && (
        <div className="space-y-4">
          <form onSubmit={(e) => { e.preventDefault(); load(); }} className="rounded-xl border border-[#D5DFEA] bg-white p-4 flex flex-wrap gap-3">
            <div className="flex-1 min-w-[200px] relative">
              <Search className="w-4 h-4 text-[#64748B] absolute start-3 top-1/2 -translate-y-1/2" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, company, or skill..." className="w-full rounded-lg border border-[#CBD5E1] ps-9 pe-3 py-2 text-sm" />
            </div>
            <select value={location} onChange={(e) => setLocation(e.target.value)} className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
              {['All', 'Cairo', 'Alexandria', 'Giza'].map((loc) => <option key={loc} value={loc}>{loc}</option>)}
            </select>
            <button type="submit" className="rounded-lg bg-[#193653] px-4 py-2 text-sm font-semibold text-white cursor-pointer">Search</button>
          </form>

          <div className="grid md:grid-cols-2 gap-4">
            {jobs.map((job) => (
              <div key={job.id} className="rounded-xl border border-[#D5DFEA] bg-white p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#4C627A]">{job.company} · {job.location} · {job.workMode}</p>
                    <h3 className="font-display text-lg font-bold text-[#193653] mt-0.5">{job.title}</h3>
                  </div>
                  <button type="button" onClick={() => toggleSave(job)} aria-label="Save job" className="p-2 rounded-lg border border-[#D5DFEA] cursor-pointer">
                    <Bookmark className="w-4 h-4 text-[#218C83]" fill={job.saved ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <p className="text-sm text-[#4C627A] leading-relaxed">{job.description}</p>
                <p className="text-xs text-[#64748B]">Skills: {job.skills.join(' · ')} · Deadline {job.deadline}</p>
                <div className="mt-auto pt-2 flex items-center justify-between">
                  {job.applied ? (
                    <StatusLabel tone="success" label="Applied" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isSignedIn) {
                          setBanner({ tone: 'info', msg: 'Please sign in to apply for jobs.' });
                          return;
                        }
                        setApplyJob(job);
                      }}
                      className="rounded-lg bg-[#218C83] hover:bg-[#196f68] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      Apply Now
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'paths' && (
        <div className="space-y-4">
          {lessons.map((l) => (
            <div key={l.id} className="rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#218C83] font-semibold">{l.pathName} · +{l.coinReward} coins</p>
                  <h3 className="font-display text-lg font-bold text-[#193653]">{l.title}</h3>
                  <p className="text-xs font-arabic text-[#4C627A]">{l.titleAr}</p>
                </div>
                <button
                  type="button"
                  onClick={() => completeLesson(l.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${
                    l.completed ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]' : 'bg-[#218C83] text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {l.completed ? 'Completed' : 'Complete Lesson'}
                </button>
              </div>
              <p className="text-sm text-[#4C627A]">{l.summary}</p>
              <div className="rounded-lg bg-[#E8F1F7]/60 p-3 text-xs text-[#193653]">
                <strong>Scenario:</strong> {l.workplaceScenario}
              </div>
              <ul className="text-xs text-[#4C627A] list-disc list-inside space-y-1">
                {l.interviewTips.map((tip) => <li key={tip}>{tip}</li>)}
              </ul>
            </div>
          ))}
        </div>
      )}

      {tab === 'applications' && (
        <div className="rounded-xl border border-[#D5DFEA] bg-white p-5">
          {apps.length === 0 ? (
            <p className="text-sm text-[#4C627A]">You haven’t submitted any job applications yet.</p>
          ) : (
            <div className="divide-y divide-[#E8F1F7]">
              {apps.map((a) => (
                <div key={a.id} className="py-3 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-semibold text-[#193653]">{a.jobTitle}</p>
                    <p className="text-xs text-[#4C627A]">{a.company} · Applied {new Date(a.appliedAt).toLocaleDateString()}</p>
                  </div>
                  <StatusLabel tone="info" label={a.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={!!applyJob} title={`Apply: ${applyJob?.title || ''}`} onClose={() => setApplyJob(null)}>
        <form onSubmit={submitApply} className="space-y-3">
          <p className="text-xs text-[#4C627A]">{applyJob?.company} · {applyJob?.location}</p>
          <textarea required minLength={10} rows={4} value={coverNote} onChange={(e) => setCoverNote(e.target.value)} placeholder="Write a concise cover note highlighting your relevant skills and projects..." className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          <input value={accessibilityRequest} onChange={(e) => setAccessibilityRequest(e.target.value)} placeholder="Optional interview accommodation (e.g., live captions, ESL interpreter)" className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setApplyJob(null)} className="rounded-lg border border-[#D5DFEA] px-4 py-2 text-sm font-semibold cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#218C83] px-4 py-2 text-sm font-semibold text-white cursor-pointer">Submit Application</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
