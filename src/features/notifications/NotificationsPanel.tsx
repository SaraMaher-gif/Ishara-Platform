// FR3 Notification Center
import React, { useEffect, useState } from 'react';
import { CheckCheck } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { EmptyState, StatusLabel } from '../../components/ui/Primitives.tsx';
import type { AppRouteKey } from '../../shared/dto.ts';

interface NotificationRow {
  id: number;
  category: string;
  title: string;
  message: string;
  isRead: boolean;
  linkTarget: string;
  createdAt: string;
}

export const NotificationsPanel: React.FC<{
  isSignedIn: boolean;
  onNavigate: (r: AppRouteKey) => void;
  onUnreadChange: (count: number) => void;
}> = ({ isSignedIn, onNavigate, onUnreadChange }) => {
  const [rows, setRows] = useState<NotificationRow[]>([]);

  const load = async () => {
    if (!isSignedIn) return;
    try {
      const data = await api.get<{ notifications: NotificationRow[] }>('/api/notifications');
      setRows(data.notifications);
      onUnreadChange(data.notifications.filter((n) => !n.isRead).length);
    } catch {
      // handled
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn]);

  const markRead = async (n: NotificationRow) => {
    await api.post(`/api/notifications/${n.id}/read`);
    await load();
    onNavigate((n.linkTarget as AppRouteKey) || 'home');
  };

  const markAll = async () => {
    await api.post('/api/notifications/read-all');
    load();
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-[#193653]">Notifications</h1>
        {rows.some((r) => !r.isRead) && (
          <button type="button" onClick={markAll} className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5DFEA] bg-white px-3 py-1.5 text-xs font-semibold text-[#193653] cursor-pointer">
            <CheckCheck className="w-4 h-4 text-[#218C83]" /> Mark all read
          </button>
        )}
      </div>

      {!isSignedIn || rows.length === 0 ? (
        <EmptyState
          title="You're all caught up"
          description="Notifications for completed lessons, quiz results, teacher feedback, bookings, and alerts appear here."
        />
      ) : (
        <div className="rounded-xl border border-[#D5DFEA] bg-white divide-y divide-[#E8F1F7]">
          {rows.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => markRead(n)}
              className={`w-full p-4 text-start hover:bg-[#F4F6F8] cursor-pointer flex items-start justify-between gap-4 ${n.isRead ? 'opacity-75' : ''}`}
            >
              <div>
                <p className="text-xs text-[#218C83] font-semibold">{n.category} · {new Date(n.createdAt).toLocaleString()}</p>
                <h2 className="text-sm font-bold text-[#193653] mt-0.5">{n.title}</h2>
                <p className="text-sm text-[#4C627A] mt-0.5">{n.message}</p>
              </div>
              <StatusLabel tone={n.isRead ? 'neutral' : 'info'} label={n.isRead ? 'Read' : 'New'} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
