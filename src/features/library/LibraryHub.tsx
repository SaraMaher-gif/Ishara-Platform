// FR17 Accessible Digital Library + FR18 Offline Learning (IndexedDB + Offline Emergency Card)
import React, { useEffect, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.ts';
import {
  OFFLINE_EMERGENCY_CARD,
  deleteOfflinePack,
  listOfflinePacks,
  saveOfflinePack,
  type OfflinePack,
} from '../../lib/offline-store.ts';
import { FeedbackBanner, Modal, SafeImage, StatusLabel } from '../../components/ui/Primitives.tsx';
import { MEDIA } from '../../lib/media.ts';

interface LibraryResource {
  id: number;
  title: string;
  titleAr: string;
  resourceType: string;
  ageGroup: string;
  subject: string;
  summary: string;
  accessibilityTags: string[];
  contentBody: string;
  mediaUrl: string | null;
  sizeKb: number;
  downloaded: boolean;
}

export const LibraryHub: React.FC<{ isSignedIn: boolean }> = ({ isSignedIn }) => {
  const [resources, setResources] = useState<LibraryResource[]>([]);
  const [offlinePacks, setOfflinePacks] = useState<OfflinePack[]>([]);
  const [q, setQ] = useState('');
  const [type, setType] = useState('All');
  const [ageGroup, setAgeGroup] = useState('All');
  const [reader, setReader] = useState<{ title: string; body: string } | null>(null);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error' | 'info'; msg: string } | null>(null);

  const loadLibrary = async () => {
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('q', q.trim());
      if (type !== 'All') qs.set('type', type);
      if (ageGroup !== 'All') qs.set('ageGroup', ageGroup);
      const data = await api.get<{ resources: LibraryResource[] }>(`/api/library?${qs}`);
      setResources(data.resources);
    } catch {
      // Offline fallback: user still sees IndexedDB packs!
    }
    const local = await listOfflinePacks();
    if (!local.some((p) => p.id === OFFLINE_EMERGENCY_CARD.id)) {
      await saveOfflinePack(OFFLINE_EMERGENCY_CARD);
      setOfflinePacks(await listOfflinePacks());
    } else {
      setOfflinePacks(local);
    }
  };

  useEffect(() => {
    loadLibrary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, ageGroup, isSignedIn]);

  const handleDownload = async (res: LibraryResource) => {
    await saveOfflinePack({
      id: `library-${res.id}`,
      kind: 'library',
      title: res.title,
      titleAr: res.titleAr,
      summary: res.summary,
      content: res.contentBody,
      sizeKb: res.sizeKb,
      savedAt: new Date().toISOString(),
    });
    if (isSignedIn) {
      await api.post(`/api/library/${res.id}/download`).catch(() => {});
    }
    setBanner({ tone: 'success', msg: `Saved "${res.title}" (${res.sizeKb} KB) for offline reading in IndexedDB.` });
    loadLibrary();
  };

  const handleDeleteOffline = async (pack: OfflinePack) => {
    await deleteOfflinePack(pack.id);
    if (isSignedIn && pack.id.startsWith('library-')) {
      const id = Number(pack.id.replace('library-', ''));
      await api.delete(`/api/library/${id}/download`).catch(() => {});
    }
    setBanner({ tone: 'info', msg: `Removed "${pack.title}" from offline storage.` });
    loadLibrary();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#D5DFEA] bg-white overflow-hidden grid md:grid-cols-12">
        <div className="md:col-span-7 p-6 flex flex-col justify-center">
          <h1 className="font-display text-2xl font-bold text-[#193653]">Accessible Digital Library & Offline Packs</h1>
          <p className="text-sm text-[#4C627A] mt-2">
            Explore stories, books, cartoons, and educator guides. Download items to browser IndexedDB for zero-connectivity study.
          </p>
        </div>
        <div className="md:col-span-5">
          <SafeImage src={MEDIA.digitalLibrary} alt="Accessible storybooks and tablet" className="w-full h-40 md:h-full object-cover" />
        </div>
      </div>

      {banner && <FeedbackBanner tone={banner.tone} message={banner.msg} onDismiss={() => setBanner(null)} />}

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadLibrary();
        }}
        className="rounded-xl border border-[#D5DFEA] bg-white p-4 flex flex-wrap gap-3"
      >
        <div className="flex-1 min-w-[200px] relative">
          <Search className="w-4 h-4 text-[#64748B] absolute start-3 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search books, stories, subjects..." className="w-full rounded-lg border border-[#CBD5E1] ps-9 pe-3 py-2 text-sm" />
        </div>
        <select value={type} onChange={(e) => setType(e.target.value)} className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
          {['All', 'Book', 'Story', 'Cartoon', 'Video', 'Guide'].map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
          {['All', 'Children', 'Teens', 'Adults', 'All Ages'].map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <button type="submit" className="rounded-lg bg-[#193653] px-4 py-2 text-sm font-semibold text-white cursor-pointer">Filter</button>
      </form>

      {/* Library Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {resources.map((r) => (
          <div key={r.id} className="rounded-xl border border-[#D5DFEA] bg-white overflow-hidden flex flex-col">
            <SafeImage src={r.mediaUrl} alt={r.title} className="w-full h-36 object-cover" />
            <div className="p-4 flex-1 flex flex-col gap-2">
              <p className="text-xs text-[#4C627A]">{r.resourceType} · {r.ageGroup} · {r.sizeKb} KB</p>
              <h3 className="font-display font-bold text-[#193653]">{r.title}</h3>
              <p className="text-xs text-[#218C83] font-arabic">{r.titleAr}</p>
              <p className="text-xs text-[#4C627A] leading-relaxed flex-1">{r.summary}</p>
              <p className="text-[11px] text-[#64748B]">{r.accessibilityTags.join(' · ')}</p>
              <div className="flex items-center gap-2 pt-2">
                <button type="button" onClick={() => setReader({ title: r.title, body: r.contentBody })} className="flex-1 rounded-lg bg-[#193653] py-2 text-xs font-semibold text-white cursor-pointer">
                  Read
                </button>
                <button type="button" onClick={() => handleDownload(r)} className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#218C83] px-3 py-2 text-xs font-semibold text-[#218C83] hover:bg-[#218C83]/10 cursor-pointer">
                  <Download className="w-3.5 h-3.5" /> Save Offline
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Offline Storage Manager */}
      <section className="rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#193653]">Saved Offline in Browser (IndexedDB)</h2>
          <StatusLabel tone="success" label={`${offlinePacks.length} items ready offline`} />
        </div>
        <div className="divide-y divide-[#E8F1F7]">
          {offlinePacks.map((p) => (
            <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-semibold text-[#193653]">{p.title}</p>
                <p className="text-xs text-[#4C627A] capitalize">{p.kind} · {p.sizeKb} KB · Saved {new Date(p.savedAt).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setReader({ title: p.title, body: p.content })} className="rounded-lg border border-[#D5DFEA] px-3 py-1.5 text-xs font-semibold text-[#193653] cursor-pointer">
                  Open
                </button>
                {p.kind !== 'emergency' && (
                  <button type="button" onClick={() => handleDeleteOffline(p)} aria-label={`Delete ${p.title}`} className="p-1.5 rounded-lg text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <Modal open={!!reader} title={reader?.title || ''} onClose={() => setReader(null)}>
        <div className="whitespace-pre-line text-sm text-[#193653] leading-relaxed">{reader?.body}</div>
      </Modal>
    </div>
  );
};
