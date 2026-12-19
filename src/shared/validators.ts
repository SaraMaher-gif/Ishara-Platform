import { z } from 'zod';
import { UserRole } from './dto.ts';

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  bio: z.string().trim().max(500).nullable().optional(),
  specialization: z.string().trim().max(120).nullable().optional(),
  preferredLanguage: z.enum(['en', 'ar']).optional(),
  captionFontSize: z.number().int().min(14).max(36).optional(),
  textSizePref: z.enum(['normal', 'large', 'xlarge']).optional(),
  dailyNotificationsEnabled: z.boolean().optional(),
  requestedRole: z.nativeEnum(UserRole).optional(),
});

export const lessonProgressSchema = z.object({
  lastPositionSec: z.number().int().min(0).max(7200).optional(),
});

export const quizSubmitSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.number().int().positive(),
      selectedIndex: z.number().int().min(0).max(10),
    }),
  ).min(1),
});

export const gameResultSchema = z.object({
  gameType: z.enum(['fingerspelling', 'sign_to_meaning', 'meaning_to_sign', 'ai_recognition']),
  score: z.number().int().min(0).max(1000),
  maxScore: z.number().int().min(1).max(1000),
  feedback: z.string().trim().max(300).optional(),
});

export const signContributionSchema = z.object({
  term: z.string().trim().min(2).max(80),
  termAr: z.string().trim().min(1).max(80),
  category: z.string().trim().min(2).max(50),
  description: z.string().trim().min(10).max(800),
  handshapeGuide: z.string().trim().min(5).max(500),
  mediaUrl: z.string().trim().max(400).optional().nullable(),
});

export const emergencyContactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  relationship: z.string().trim().min(2).max(50),
  phone: z.string().trim().min(6).max(30),
  email: z.string().trim().email().max(120).optional().or(z.literal('')),
  preferredLanguage: z.enum(['en', 'ar']).default('en'),
  notes: z.string().trim().max(300).optional().or(z.literal('')),
});

export const emergencyRequestSchema = z.object({
  category: z.enum(['Medical', 'Safety Threat', 'Lost / Assistance', 'Communication Help', 'Accessibility Urgent']),
  messageText: z.string().trim().min(3).max(600),
  recipientContactIds: z.array(z.number().int().positive()).min(1, 'Select at least one recipient'),
  locationNote: z.string().trim().max(240).optional().or(z.literal('')),
});

export const bookingCreateSchema = z.object({
  interpreterId: z.number().int().positive(),
  slotId: z.number().int().positive().optional(),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  topic: z.string().trim().min(3).max(160),
  mode: z.enum(['video', 'in_person']).default('video'),
});

export const messageCreateSchema = z.object({
  recipientId: z.number().int().positive(),
  studentId: z.number().int().positive().optional().nullable(),
  body: z.string().trim().min(1).max(1200),
  isFeedback: z.boolean().optional(),
  recommendation: z.string().trim().max(400).optional().nullable(),
  difficultyFlag: z.boolean().optional(),
});

export const communityPostSchema = z.object({
  category: z.enum(['Family Tips', 'School Inclusion', 'ESL Practice', 'Success Stories', 'Events']),
  title: z.string().trim().min(4).max(140),
  body: z.string().trim().min(10).max(2000),
});

export const commentCreateSchema = z.object({
  body: z.string().trim().min(2).max(800),
});

export const reportCreateSchema = z.object({
  targetType: z.enum(['post', 'sign', 'bullying', 'harassment', 'user']),
  targetId: z.number().int().min(0).default(0),
  reason: z.string().trim().min(6).max(1200),
  isConfidential: z.boolean().default(false),
});

export const jobApplicationSchema = z.object({
  coverNote: z.string().trim().min(10).max(1500),
  accessibilityRequest: z.string().trim().max(400).optional().or(z.literal('')),
});

export const jobCreateSchema = z.object({
  title: z.string().trim().min(3).max(120),
  company: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(100),
  workMode: z.enum(['Remote', 'Hybrid', 'On-site']),
  skills: z.array(z.string().trim().min(1)).min(1),
  description: z.string().trim().min(10).max(2000),
  responsibilities: z.string().trim().min(5).max(1500),
  qualifications: z.string().trim().min(5).max(1500),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(140),
  body: z.string().trim().min(5).max(1500),
  audienceRole: z.string().trim().default('all'),
});

export const adminReviewSchema = z.object({
  decision: z.enum(['approved', 'rejected', 'resolved', 'dismissed']),
  note: z.string().trim().max(500).optional().default(''),
});

export const translationRequestSchema = z.object({
  direction: z.enum(['text_to_sign', 'sign_to_text']),
  text: z.string().trim().max(400).optional(),
  imageBase64: z.string().max(4_000_000).optional(),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional(),
  targetWord: z.string().trim().max(80).optional(),
});
