// Admin Console — Statistics, Users/Roles, Sign Review Queue, Reports Moderation, Emergencies, Jobs
import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api.ts';
import { UserRole } from '../../shared/dto.ts';
import { FeedbackBanner, SkeletonRows, StatusLabel } from '../../components/ui/Primitives.tsx';

interface AdminData {
  stats: { users: number; lessons: number; signs: number; jobs: number; pendingSigns: number; openReports: number; emergencies: number };
  users: Array<{ id: number; displayName: string; email: string; role: string; roleApprovalStatus: string }>;
  contributions: Array<{ id: number; term: string; termAr: string; category: string; description: string; status: string; contributorName: string }>;
  reports: Array<{ id: number; targetType: string; reason: string; isConfidential: boolean; status: string }>;
  emergencies: Array<{ id: number; category: string; messageText: string; recipientNames: string[]; status: string; senderName: string }>;
}

export const AdminConsole: React.FC = () => {
  const [data, setData] = useState<AdminData | null>(null);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);

  const load = async () => {
    try {
      setData(await api.get<AdminData>('/api/admin/overview'));
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Admin access required.' });
    }
  };

  useEffect(() => {
    load();
  }, []);

  const reviewSign = async (id: number, decision: 'approved' | 'rejected') => {
    await api.post(`/api/admin/contributions/${id}/review`, { decision, note: `Reviewed via Admin Console` });
    setBanner({ tone: 'success', msg: `Contribution ${decision}.` });
    load();
  };

  const reviewReport = async (id: number, decision: 'resolved' | 'dismissed') => {
    await api.post(`/api/admin/reports/${id}/review`, { decision, note: 'Reviewed by safety team' });
    setBanner({ tone: 'success', msg: `Report marked ${decision}.` });
    load();
  };

  const approveUserRole = async (id: number, role: string) => {
    await api.post(`/api/admin/users/${id}/role`, { role, roleApprovalStatus: 'approved' });
    setBanner({ tone: 'success', msg: 'User role updated and approved.' });
    load();
  };

  if (!data && !banner) return <SkeletonRows rows={4} />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-[#193653]">Administrator Console</h1>
      {banner && <FeedbackBanner tone={banner.tone} message={banner.msg} onDismiss={() => setBanner(null)} />}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Users', val: data.stats.users },
              { label: 'Approved Signs', val: data.stats.signs },
              { label: 'Pending Contributions', val: data.stats.pendingSigns },
              { label: 'Open Reports', val: data.stats.openReports },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-[#D5DFEA] bg-white p-4">
                <p className="text-xs text-[#4C627A]">{k.label}</p>
                <p className="font-mono-num text-2xl font-bold text-[#193653] mt-1">{k.val}</p>
              </div>
            ))}
          </div>

          <section className="rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-[#193653]">Sign Contribution Queue</h2>
            {data.contributions.map((c) => (
              <div key={c.id} className="py-3 border-t border-[#E8F1F7] first:border-t-0 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-[#193653]">{c.term} · {c.termAr}</p>
                  <p className="text-xs text-[#4C627A]">{c.category} · by {c.contributorName} — {c.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusLabel tone={c.status === 'approved' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'} label={c.status} />
                  {c.status === 'pending' && (
                    <>
                      <button type="button" onClick={() => reviewSign(c.id, 'approved')} className="rounded-lg bg-[#218C83] px-3 py-1 text-xs font-semibold text-white cursor-pointer">Approve</button>
                      <button type="button" onClick={() => reviewSign(c.id, 'rejected')} className="rounded-lg border border-[#FECACA] px-3 py-1 text-xs font-semibold text-[#B91C1C] cursor-pointer">Reject</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </section>

          <section className="rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-[#193653]">Users & Role Approvals</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-[#D5DFEA] text-xs text-[#4C627A]">
                  <tr>
                    <th className="py-2 text-start">Name</th>
                    <th className="py-2 text-start">Email</th>
                    <th className="py-2 text-start">Role</th>
                    <th className="py-2 text-start">Status</th>
                    <th className="py-2 text-end">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8F1F7]">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2 font-semibold text-[#193653]">{u.displayName}</td>
                      <td className="py-2 text-[#4C627A]">{u.email}</td>
                      <td className="py-2 capitalize">{u.role}</td>
                      <td className="py-2"><StatusLabel tone={u.roleApprovalStatus === 'approved' ? 'success' : 'warning'} label={u.roleApprovalStatus} /></td>
                      <td className="py-2 text-end">
                        <select
                          aria-label={`Change role for ${u.displayName}`}
                          value={u.role}
                          onChange={(e) => approveUserRole(u.id, e.target.value)}
                          className="rounded border border-[#CBD5E1] px-2 py-1 text-xs bg-white"
                        >
                          {Object.values(UserRole).map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-[#193653]">Safety & Moderation Reports</h2>
            {data.reports.length === 0 ? (
              <p className="text-sm text-[#4C627A]">No open reports.</p>
            ) : (
              data.reports.map((r) => (
                <div key={r.id} className="py-2.5 border-t border-[#E8F1F7] first:border-t-0 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-semibold text-[#193653] capitalize">{r.targetType}{r.isConfidential ? ' (Confidential)' : ''}</p>
                    <p className="text-xs text-[#4C627A]">{r.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusLabel tone={r.status === 'open' ? 'warning' : 'success'} label={r.status} />
                    {r.status === 'open' && (
                      <button type="button" onClick={() => reviewReport(r.id, 'resolved')} className="rounded-lg bg-[#193653] px-3 py-1 text-xs font-semibold text-white cursor-pointer">Resolve</button>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        </>
      )}
    </div>
  );
};
