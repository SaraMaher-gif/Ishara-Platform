import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api.ts';
import { useI18n } from '../../lib/i18n.tsx';
import { ROLE_LABELS, UserRole, type UserProfileDto } from '../../shared/dto.ts';
import { FeedbackBanner, StatusLabel } from '../../components/ui/Primitives.tsx';

export const ProfileView: React.FC<{
  profile: UserProfileDto;
  onUpdated: (p: UserProfileDto) => void;
}> = ({ profile, onUpdated }) => {
  const { setLang, setTextScale, t } = useI18n();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [specialization, setSpecialization] = useState(profile.specialization ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'ar'>(profile.preferredLanguage);
  const [textSizePref, setTextSizePref] = useState<'normal' | 'large' | 'xlarge'>(profile.textSizePref);
  const [captionFontSize, setCaptionFontSize] = useState(profile.captionFontSize);
  const [dailyNotificationsEnabled, setDailyNotificationsEnabled] = useState(profile.dailyNotificationsEnabled);
  const [requestedRole, setRequestedRole] = useState<UserRole>(profile.role);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setBio(profile.bio ?? '');
    setSpecialization(profile.specialization ?? '');
    setPreferredLanguage(profile.preferredLanguage);
    setTextSizePref(profile.textSizePref);
    setCaptionFontSize(profile.captionFontSize);
    setDailyNotificationsEnabled(profile.dailyNotificationsEnabled);
    setRequestedRole(profile.role);
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await api.patch<{ profile: UserProfileDto }>('/api/me', {
        displayName,
        bio: bio || null,
        specialization: specialization || null,
        preferredLanguage,
        textSizePref,
        captionFontSize: Number(captionFontSize),
        dailyNotificationsEnabled,
        requestedRole,
      });
      setLang(res.profile.preferredLanguage);
      setTextScale(res.profile.textSizePref);
      onUpdated(res.profile);
      setFeedback({ tone: 'success', msg: 'Profile and accessibility settings saved to PostgreSQL.' });
    } catch (err) {
      setFeedback({ tone: 'error', msg: err instanceof Error ? err.message : 'Failed to save profile' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#193653]">
          {t('Profile & Accessibility Settings', 'الملف الشخصي وإعدادات الإتاحة')}
        </h1>
        <p className="text-sm text-[#4C627A] mt-1">
          {profile.email} · {ROLE_LABELS[profile.role].en} ·{' '}
          <StatusLabel
            tone={profile.roleApprovalStatus === 'approved' ? 'success' : 'warning'}
            label={profile.roleApprovalStatus === 'approved' ? 'Approved Role' : 'Pending Admin Approval'}
          />
        </p>
      </div>

      {feedback && <FeedbackBanner tone={feedback.tone} message={feedback.msg} onDismiss={() => setFeedback(null)} />}

      <form onSubmit={handleSave} className="rounded-xl border border-[#D5DFEA] bg-white p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block text-sm">
            <span className="font-semibold text-[#193653]">Display Name</span>
            <input
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm">
            <span className="font-semibold text-[#193653]">Role</span>
            <select
              value={requestedRole}
              onChange={(e) => setRequestedRole(e.target.value as UserRole)}
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white"
            >
              {Object.values(UserRole).map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role].en} ({ROLE_LABELS[role].ar})
                </option>
              ))}
            </select>
            <span className="text-xs text-[#4C627A] mt-1 block">
              Professional and Admin roles enter Pending review unless already approved.
            </span>
          </label>
        </div>

        <label className="block text-sm">
          <span className="font-semibold text-[#193653]">Specialization / Focus</span>
          <input
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            placeholder="e.g., Beginner ESL learner, Parent, Medical interpreter"
            className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
          />
        </label>

        <label className="block text-sm">
          <span className="font-semibold text-[#193653]">Bio</span>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
          />
        </label>

        <div className="border-t border-[#D5DFEA] pt-5 grid sm:grid-cols-3 gap-4">
          <label className="block text-sm">
            <span className="font-semibold text-[#193653]">Interface Language</span>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as 'en' | 'ar')}
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white"
            >
              <option value="en">English (LTR)</option>
              <option value="ar">العربية (RTL)</option>
            </select>
          </label>

          <label className="block text-sm">
            <span className="font-semibold text-[#193653]">Reading Text Size</span>
            <select
              value={textSizePref}
              onChange={(e) => setTextSizePref(e.target.value as 'normal' | 'large' | 'xlarge')}
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white"
            >
              <option value="normal">Standard (16px)</option>
              <option value="large">Large (17.5px)</option>
              <option value="xlarge">Extra Large (19px)</option>
            </select>
          </label>

          <label className="block text-sm">
            <span className="font-semibold text-[#193653]">Caption Size: {captionFontSize}px</span>
            <input
              type="range"
              min={14}
              max={36}
              value={captionFontSize}
              onChange={(e) => setCaptionFontSize(Number(e.target.value))}
              className="mt-3 w-full accent-[#218C83]"
            />
          </label>
        </div>

        <label className="flex items-center gap-3 text-sm text-[#193653] cursor-pointer">
          <input
            type="checkbox"
            checked={dailyNotificationsEnabled}
            onChange={(e) => setDailyNotificationsEnabled(e.target.checked)}
            className="w-4 h-4 accent-[#218C83]"
          />
          <span>Enable Daily Sign practice notifications</span>
        </label>

        {profile.equippedItems.length > 0 && (
          <div className="border-t border-[#D5DFEA] pt-4">
            <p className="text-xs font-semibold text-[#4C627A] mb-2">Equipped Avatar Cosmetics</p>
            <div className="flex flex-wrap gap-3 text-xs text-[#193653]">
              {profile.equippedItems.map((item) => (
                <span key={item.code} className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full inline-block border border-[#193653]/20" style={{ backgroundColor: item.accentHex }} />
                  {item.name} ({item.slot})
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#218C83] hover:bg-[#196f68] disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};
