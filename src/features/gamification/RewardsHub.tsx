// FR7 Gamification (Wallet, Streaks, Badges, Leaderboards) + FR8 Avatar Shop
import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Coins, ShoppingBag, Trophy } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { FeedbackBanner, SkeletonRows, StatusLabel } from '../../components/ui/Primitives.tsx';

interface OverviewData {
  wallet: { balance: number; totalEarned: number; currentStreak: number; longestStreak: number } | null;
  transactions: Array<{ id: number; amount: number; kind: string; description: string; createdAt: string }>;
  achievements: Array<{ id: number; title: string; description: string; requirementLabel: string; coinBonus: number; earned: boolean }>;
  shopItems: Array<{ id: number; name: string; nameAr: string; slot: string; priceCoins: number; accentHex: string; description: string; owned: boolean; equipped: boolean }>;
  leaderboard: Array<{ userId: number; displayName: string; role: string; totalEarned: number; currentStreak: number }>;
  streakLeaderboard: Array<{ userId: number; displayName: string; role: string; totalEarned: number; currentStreak: number }>;
}

export const RewardsHub: React.FC<{
  isSignedIn: boolean;
  onProfileRefresh: () => void;
}> = ({ isSignedIn, onProfileRefresh }) => {
  const [data, setData] = useState<OverviewData | null>(null);
  const [boardTab, setBoardTab] = useState<'coins' | 'streak'>('coins');
  const [banner, setBanner] = useState<{ tone: 'success' | 'error' | 'info'; msg: string } | null>(null);

  const load = async () => {
    try {
      setData(await api.get<OverviewData>('/api/gamification'));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
  }, [isSignedIn]);

  const handlePurchase = async (id: number) => {
    if (!isSignedIn) {
      setBanner({ tone: 'info', msg: 'Please sign in to purchase avatar cosmetics.' });
      return;
    }
    try {
      await api.post(`/api/gamification/shop/${id}/purchase`);
      setBanner({ tone: 'success', msg: 'Item purchased and added to your wardrobe!' });
      load();
      onProfileRefresh();
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Purchase failed.' });
    }
  };

  const handleEquip = async (id: number) => {
    try {
      const res = await api.post<{ equipped: boolean }>(`/api/gamification/shop/${id}/equip`);
      setBanner({ tone: 'success', msg: res.equipped ? 'Item equipped on your profile.' : 'Item unequipped.' });
      load();
      onProfileRefresh();
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Could not update item.' });
    }
  };

  if (!data) return <SkeletonRows rows={4} />;

  const board = boardTab === 'coins' ? data.leaderboard : data.streakLeaderboard;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#193653]">Wallet, Rewards & Avatar Shop</h1>
        <p className="text-sm text-[#4C627A] mt-1">
          Earn coins from lessons, quizzes, and mini-games. Every purchase runs inside a verified database transaction.
        </p>
      </div>

      {banner && <FeedbackBanner tone={banner.tone} message={banner.msg} onDismiss={() => setBanner(null)} />}

      {/* Wallet KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#D5DFEA] bg-white p-4">
          <p className="text-xs text-[#4C627A] inline-flex items-center gap-1.5"><Coins className="w-3.5 h-3.5 text-[#218C83]" /> Balance</p>
          <p className="font-mono-num text-2xl font-bold text-[#193653] mt-1">{data.wallet?.balance ?? 0}</p>
        </div>
        <div className="rounded-xl border border-[#D5DFEA] bg-white p-4">
          <p className="text-xs text-[#4C627A]">Total Earned</p>
          <p className="font-mono-num text-2xl font-bold text-[#193653] mt-1">{data.wallet?.totalEarned ?? 0}</p>
        </div>
        <div className="rounded-xl border border-[#D5DFEA] bg-white p-4">
          <p className="text-xs text-[#4C627A]">Current Streak</p>
          <p className="font-mono-num text-2xl font-bold text-[#193653] mt-1">{data.wallet?.currentStreak ?? 0} days</p>
        </div>
        <div className="rounded-xl border border-[#D5DFEA] bg-white p-4">
          <p className="text-xs text-[#4C627A]">Badges Earned</p>
          <p className="font-mono-num text-2xl font-bold text-[#193653] mt-1">
            {data.achievements.filter((a) => a.earned).length}/{data.achievements.length}
          </p>
        </div>
      </div>

      {/* Avatar Shop */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-[#193653] inline-flex items-center gap-2">
          <ShoppingBag className="w-5 h-5 text-[#218C83]" /> Avatar Customization Shop
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.shopItems.map((item) => (
            <div key={item.id} className="rounded-xl border border-[#D5DFEA] bg-white p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold border-4" style={{ backgroundColor: '#193653', borderColor: item.accentHex }}>
                  {item.slot.slice(0, 1).toUpperCase()}
                </div>
                <span className="font-mono-num text-sm font-bold text-[#193653]">{item.priceCoins} coins</span>
              </div>
              <div>
                <p className="text-xs text-[#4C627A] capitalize">{item.slot} · {item.nameAr}</p>
                <h3 className="font-display font-bold text-[#193653]">{item.name}</h3>
                <p className="text-xs text-[#4C627A] mt-1">{item.description}</p>
              </div>
              <div className="mt-auto">
                {item.owned ? (
                  <button
                    type="button"
                    onClick={() => handleEquip(item.id)}
                    className={`w-full rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${
                      item.equipped
                        ? 'border border-[#218C83] text-[#218C83] bg-white'
                        : 'bg-[#193653] text-white hover:bg-[#12273c]'
                    }`}
                  >
                    {item.equipped ? 'Unequip' : 'Equip Item'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handlePurchase(item.id)}
                    className="w-full rounded-lg bg-[#218C83] hover:bg-[#196f68] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Purchase ({item.priceCoins} coins)
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Leaderboards */}
        <section className="lg:col-span-7 rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#193653] inline-flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#218C83]" /> Leaderboards
            </h2>
            <div className="flex items-center gap-1 p-1 bg-[#E8F1F7] rounded-lg">
              <button
                type="button"
                onClick={() => setBoardTab('coins')}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${boardTab === 'coins' ? 'bg-white text-[#193653]' : 'text-[#4C627A]'}`}
              >
                All-Time Coins
              </button>
              <button
                type="button"
                onClick={() => setBoardTab('streak')}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${boardTab === 'streak' ? 'bg-white text-[#193653]' : 'text-[#4C627A]'}`}
              >
                Daily Streak
              </button>
            </div>
          </div>
          <div className="divide-y divide-[#E8F1F7]">
            {board.map((row, idx) => (
              <div key={row.userId} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-3">
                  <span className="font-mono-num w-6 text-xs font-bold text-[#4C627A]">#{idx + 1}</span>
                  <div>
                    <p className="font-semibold text-[#193653]">{row.displayName}</p>
                    <p className="text-xs text-[#4C627A] capitalize">{row.role}</p>
                  </div>
                </div>
                <span className="font-mono-num font-bold text-[#193653]">
                  {boardTab === 'coins' ? `${row.totalEarned} coins` : `${row.currentStreak} days`}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Achievements & Ledger */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-[#193653] inline-flex items-center gap-2">
              <Award className="w-4 h-4 text-[#218C83]" /> Achievements
            </h2>
            {data.achievements.map((a) => (
              <div key={a.id} className="flex items-start justify-between gap-2 text-sm border-t border-[#E8F1F7] pt-2.5 first:border-t-0 first:pt-0">
                <div>
                  <p className="font-semibold text-[#193653]">{a.title}</p>
                  <p className="text-xs text-[#4C627A]">{a.requirementLabel}</p>
                </div>
                {a.earned ? (
                  <StatusLabel tone="success" label="Earned" />
                ) : (
                  <span className="text-xs text-[#64748B]">+{a.coinBonus}c</span>
                )}
              </div>
            ))}
          </div>

          {data.transactions.length > 0 && (
            <div className="rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-2">
              <h2 className="font-display text-base font-bold text-[#193653] inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#218C83]" /> Recent Wallet Activity
              </h2>
              {data.transactions.slice(0, 6).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-2 text-xs py-1.5 border-t border-[#E8F1F7] first:border-t-0">
                  <span className="text-[#4C627A] truncate">{tx.description}</span>
                  <span className={`font-mono-num font-bold shrink-0 ${tx.amount >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}>
                    {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
