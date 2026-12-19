// Shared DTOs, ViewModels, and standard enums (mirrors ASP.NET Core MVC ViewModels & Enums)

export enum UserRole {
  Learner = 'learner',
  Parent = 'parent',
  Teacher = 'teacher',
  Admin = 'admin',
  EmergencyContact = 'emergency_contact',
  Psychologist = 'psychologist',
  Interpreter = 'interpreter',
  Other = 'other',
}

export const ROLE_LABELS: Record<UserRole, { en: string; ar: string }> = {
  [UserRole.Learner]: { en: 'Learner', ar: 'متعلم' },
  [UserRole.Parent]: { en: 'Parent / Guardian', ar: 'ولي أمر' },
  [UserRole.Teacher]: { en: 'Teacher', ar: 'معلم' },
  [UserRole.Admin]: { en: 'Administrator', ar: 'مدير النظام' },
  [UserRole.EmergencyContact]: { en: 'Emergency Contact', ar: 'جهة اتصال طارئة' },
  [UserRole.Psychologist]: { en: 'Psychologist', ar: 'أخصائي نفسي' },
  [UserRole.Interpreter]: { en: 'Interpreter', ar: 'مترجم إشارة' },
  [UserRole.Other]: { en: 'Registered Member', ar: 'عضو مسجل' },
};

export enum ApprovalStatus {
  Approved = 'approved',
  Pending = 'pending',
  Rejected = 'rejected',
}

export enum EmergencyStatus {
  Sent = 'sent',
  Acknowledged = 'acknowledged',
  Resolved = 'resolved',
}

export enum BookingStatus {
  Confirmed = 'confirmed',
  Cancelled = 'cancelled',
  Completed = 'completed',
}

export enum ApplicationStatus {
  Submitted = 'submitted',
  UnderReview = 'under_review',
  Shortlisted = 'shortlisted',
  Withdrawn = 'withdrawn',
}

export type AppRouteKey =
  | 'home'
  | 'learning'
  | 'dictionary'
  | 'assessments'
  | 'rewards'
  | 'communication'
  | 'family'
  | 'wellbeing'
  | 'library'
  | 'safety'
  | 'career'
  | 'admin'
  | 'notifications'
  | 'profile';

export interface UserProfileDto {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  roleApprovalStatus: ApprovalStatus;
  avatarUrl: string | null;
  preferredLanguage: 'en' | 'ar';
  captionFontSize: number;
  textSizePref: 'normal' | 'large' | 'xlarge';
  dailyNotificationsEnabled: boolean;
  bio: string | null;
  specialization: string | null;
  walletBalance: number;
  currentStreak: number;
  longestStreak: number;
  equippedItems: Array<{ code: string; name: string; slot: string; accentHex: string }>;
  createdAt: string;
}

export interface ApiErrorDto {
  error: string;
  details?: string[];
}
