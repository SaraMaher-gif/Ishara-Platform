// REST API router mounting lightweight controllers (mirrors ASP.NET Core MVC Controllers)
import { Router, type Response } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  announcements,
  captionSessions,
  contentReports,
  downloadRecords,
  emergencyContacts,
  emergencyRequests,
  jobApplications,
  jobs,
  libraryResources,
  notifications,
  savedJobs,
  users,
} from '../../db/schema.ts';
import { UserRole } from '../../shared/dto.ts';
import {
  adminReviewSchema,
  announcementSchema,
  bookingCreateSchema,
  commentCreateSchema,
  communityPostSchema,
  emergencyContactSchema,
  emergencyRequestSchema,
  gameResultSchema,
  jobApplicationSchema,
  jobCreateSchema,
  messageCreateSchema,
  quizSubmitSchema,
  reportCreateSchema,
  signContributionSchema,
  translationRequestSchema,
  updateProfileSchema,
} from '../../shared/validators.ts';
import { AppError } from '../lib/errors.ts';
import { optionalAuth, requireAuth, requireRoles, type AuthRequest } from '../middleware/auth.ts';
import {
  AdminService,
  AssessmentService,
  CareerService,
  DictionaryService,
  FamilyAndCommunityService,
  GamificationService,
  LearningService,
  SafetyAndInterpreterService,
  UserProfileService,
  listAnnouncements,
  listCaptionAndTranslationData,
  saveTranslationHistory,
} from '../services/domain.services.ts';
import { signRecognitionService } from '../services/sign-recognition.service.ts';

function handleError(res: Response, err: unknown) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  console.error('API Error:', err);
  res.status(500).json({ error: 'An unexpected server error occurred. Please try again.' });
}

export const apiRouter = Router();

// --- Health & Public Overview ---
apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ishara-hub-api' });
});

apiRouter.get('/announcements', async (_req, res) => {
  try {
    res.json({ announcements: await listAnnouncements() });
  } catch (err) {
    handleError(res, err);
  }
});

// --- Auth & Profile (FR4) ---
apiRouter.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json({ profile: await UserProfileService.getFullProfile(req.appUser!) });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.patch('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile details', details: parsed.error.issues.map((i) => i.message) });
      return;
    }
    const profile = await UserProfileService.updateProfile(req.appUser!, parsed.data);
    res.json({ profile });
  } catch (err) {
    handleError(res, err);
  }
});

// --- Notifications (FR3) ---
apiRouter.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.appUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(30);
    res.json({ notifications: rows });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, req.appUser!.id)));
    res.json({ id, isRead: true });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, req.appUser!.id));
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

// --- Learning System (FR1) ---
apiRouter.get('/learning/curriculum', optionalAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await LearningService.getCurriculum(req.appUser?.id));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/learning/lessons/:id/complete', requireAuth, async (req: AuthRequest, res) => {
  try {
    const lessonId = Number(req.params.id);
    if (!Number.isInteger(lessonId) || lessonId <= 0) {
      res.status(400).json({ error: 'Invalid lesson ID' });
      return;
    }
    res.json(await LearningService.completeLesson(req.appUser!.id, lessonId));
  } catch (err) {
    handleError(res, err);
  }
});

// --- Sign Dictionary & Contributions (FR2, FR22) ---
apiRouter.get('/dictionary', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const data = await DictionaryService.listSigns({
      q: typeof req.query['q'] === 'string' ? req.query['q'] : undefined,
      category: typeof req.query['category'] === 'string' ? req.query['category'] : undefined,
      favoritesOnly: req.query['favorites'] === 'true',
      userId: req.appUser?.id,
    });
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/dictionary/:id/favorite', requireAuth, async (req: AuthRequest, res) => {
  try {
    const signId = Number(req.params.id);
    res.json(await DictionaryService.toggleFavorite(req.appUser!.id, signId));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.get('/dictionary/contributions/mine', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json({ contributions: await DictionaryService.listUserContributions(req.appUser!.id) });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/dictionary/contributions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = signContributionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required sign fields.', details: parsed.error.issues.map((i) => i.message) });
      return;
    }
    res.status(201).json({ contribution: await DictionaryService.submitContribution(req.appUser!.id, parsed.data) });
  } catch (err) {
    handleError(res, err);
  }
});

// --- Quizzes & Mini-Games (FR5, FR6) ---
apiRouter.get('/assessments/quizzes', optionalAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await AssessmentService.listQuizzes(req.appUser?.id));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/assessments/quizzes/:id/submit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = quizSubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid quiz answers' });
      return;
    }
    res.json(await AssessmentService.submitQuiz(req.appUser!.id, Number(req.params.id), parsed.data.answers));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/assessments/games', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = gameResultSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid game score payload' });
      return;
    }
    res.status(201).json({ session: await AssessmentService.recordGame(req.appUser!.id, parsed.data) });
  } catch (err) {
    handleError(res, err);
  }
});

// --- Gamification & Avatar Shop (FR7, FR8) ---
apiRouter.get('/gamification', optionalAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await GamificationService.getOverview(req.appUser?.id));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/gamification/shop/:id/purchase', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await GamificationService.purchaseAvatarItem(req.appUser!.id, Number(req.params.id)));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/gamification/shop/:id/equip', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await GamificationService.toggleEquipItem(req.appUser!.id, Number(req.params.id)));
  } catch (err) {
    handleError(res, err);
  }
});

// --- Communication, Translation & Live Captions (FR9–FR12) ---
apiRouter.get('/communication/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await listCaptionAndTranslationData(req.appUser!.id));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/communication/translate', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = translationRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid translation request' });
      return;
    }

    if (parsed.data.direction === 'text_to_sign') {
      const text = (parsed.data.text || '').trim();
      if (!text) {
        res.status(400).json({ error: 'Enter text to translate into ESL sign cards.' });
        return;
      }
      const { signs } = await DictionaryService.listSigns({});
      const words = text.toLowerCase().split(/\s+/).filter(Boolean);
      const matched = words.map((w) => {
        const hit = signs.find(
          (s) =>
            s.term.toLowerCase().includes(w) ||
            w.includes(s.term.toLowerCase().split(' ')[0]),
        );
        return hit
          ? { token: w, found: true, term: hit.term, termAr: hit.termAr, gestureKey: hit.gestureKey, guide: hit.handshapeGuide }
          : { token: w, found: false, term: w.toUpperCase(), termAr: 'تهجئة بالأصابع', gestureKey: 'alif', guide: `Fingerspell "${w.toUpperCase()}" slowly at shoulder height.` };
      });
      if (req.appUser) {
        await saveTranslationHistory(req.appUser.id, 'text_to_sign', text, matched.map((m) => m.term).join(' → '), 'ESL Dictionary Sequence');
      }
      res.json({ direction: 'text_to_sign', sequence: matched, note: 'Matched against approved ESL dictionary cards; unknown words fall back to fingerspelling guidance.' });
      return;
    }

    // Sign-to-Text via ISignRecognitionService (honest experimental adapter)
    if (!parsed.data.imageBase64 || !parsed.data.mimeType) {
      res.status(400).json({ error: 'Please capture or upload a clear camera frame first.' });
      return;
    }
    const result = await signRecognitionService.analyzeFrame({
      imageBase64: parsed.data.imageBase64,
      mimeType: parsed.data.mimeType,
      targetWord: parsed.data.targetWord,
    });
    if (req.appUser && result.configured) {
      await saveTranslationHistory(req.appUser.id, 'sign_to_text', parsed.data.targetWord || 'Camera Frame', result.suggestedMeaning, result.provider);
    }
    res.json({ direction: 'sign_to_text', result });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/communication/captions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const roomCode = String(req.body?.roomCode ?? 'lecture-1').slice(0, 50);
    const mode = req.body?.mode === 'social' ? 'social' : 'lecture';
    const language = String(req.body?.language ?? 'en-US').slice(0, 20);
    const transcript = Array.isArray(req.body?.transcript) ? req.body.transcript.slice(0, 200) : [];
    const [saved] = await db
      .insert(captionSessions)
      .values({ hostUserId: req.appUser!.id, roomCode, mode, language, transcript })
      .returning();
    res.status(201).json({ session: saved });
  } catch (err) {
    handleError(res, err);
  }
});

// --- Family, Parent Monitoring, Teacher & Community (FR13–FR15) ---
apiRouter.get('/family/parent-dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await FamilyAndCommunityService.getParentDashboard(req.appUser!));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.get('/teacher/students', requireAuth, requireRoles(UserRole.Teacher, UserRole.Admin), async (req: AuthRequest, res) => {
  try {
    res.json({ students: await FamilyAndCommunityService.getTeacherStudents(req.appUser!) });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/teacher/announcements', requireAuth, requireRoles(UserRole.Teacher, UserRole.Admin), async (req: AuthRequest, res) => {
  try {
    const parsed = announcementSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid announcement' });
      return;
    }
    const [row] = await db
      .insert(announcements)
      .values({ authorId: req.appUser!.id, ...parsed.data })
      .returning();
    res.status(201).json({ announcement: row });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.get('/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await FamilyAndCommunityService.listMessages(req.appUser!.id, typeof req.query['q'] === 'string' ? req.query['q'] : undefined));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = messageCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid message payload' });
      return;
    }
    res.status(201).json({ message: await FamilyAndCommunityService.sendMessage(req.appUser!.id, parsed.data) });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.get('/community', async (_req, res) => {
  try {
    res.json({ posts: await FamilyAndCommunityService.listCommunity() });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/community/posts', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = communityPostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete title, category, and post content.' });
      return;
    }
    res.status(201).json({ post: await FamilyAndCommunityService.createPost(req.appUser!.id, parsed.data) });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/community/posts/:id/comments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = commentCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Comment text is required.' });
      return;
    }
    res.status(201).json({ comment: await FamilyAndCommunityService.createComment(req.appUser!.id, Number(req.params.id), parsed.data.body) });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = reportCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please describe the issue or concern.' });
      return;
    }
    res.status(201).json({ report: await FamilyAndCommunityService.createReport(req.appUser!.id, parsed.data) });
  } catch (err) {
    handleError(res, err);
  }
});

// --- Well-being (FR16) ---
apiRouter.get('/wellbeing', async (_req, res) => {
  try {
    res.json(await FamilyAndCommunityService.listWellbeing());
  } catch (err) {
    handleError(res, err);
  }
});

// --- Digital Library & Download Records (FR17, FR18) ---
apiRouter.get('/library', optionalAuth, async (req: AuthRequest, res) => {
  try {
    res.json(
      await FamilyAndCommunityService.listLibrary({
        q: typeof req.query['q'] === 'string' ? req.query['q'] : undefined,
        type: typeof req.query['type'] === 'string' ? req.query['type'] : undefined,
        ageGroup: typeof req.query['ageGroup'] === 'string' ? req.query['ageGroup'] : undefined,
        userId: req.appUser?.id,
      }),
    );
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/library/:id/download', requireAuth, async (req: AuthRequest, res) => {
  try {
    const resourceId = Number(req.params.id);
    const [resource] = await db.select().from(libraryResources).where(eq(libraryResources.id, resourceId)).limit(1);
    if (!resource) {
      res.status(404).json({ error: 'Resource not found' });
      return;
    }
    await db
      .insert(downloadRecords)
      .values({ userId: req.appUser!.id, resourceId, sizeKb: resource.sizeKb })
      .onConflictDoNothing();
    res.json({ ok: true, resource });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.delete('/library/:id/download', requireAuth, async (req: AuthRequest, res) => {
  try {
    const resourceId = Number(req.params.id);
    await db
      .delete(downloadRecords)
      .where(and(eq(downloadRecords.userId, req.appUser!.id), eq(downloadRecords.resourceId, resourceId)));
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

// --- Safety, Emergency SOS & Interpreter Booking (FR19–FR21) ---
apiRouter.get('/safety', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await SafetyAndInterpreterService.getSafetyOverview(req.appUser!.id));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/safety/contacts', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = emergencyContactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid contact details', details: parsed.error.issues.map((i) => i.message) });
      return;
    }
    const [created] = await db
      .insert(emergencyContacts)
      .values({
        userId: req.appUser!.id,
        name: parsed.data.name,
        relationship: parsed.data.relationship,
        phone: parsed.data.phone,
        email: parsed.data.email || null,
        preferredLanguage: parsed.data.preferredLanguage,
        notes: parsed.data.notes || null,
      })
      .returning();
    res.status(201).json({ contact: created });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.delete('/safety/contacts/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .delete(emergencyContacts)
      .where(and(eq(emergencyContacts.id, Number(req.params.id)), eq(emergencyContacts.userId, req.appUser!.id)));
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/safety/requests', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = emergencyRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Select category, message, and at least one contact.' });
      return;
    }
    res.status(201).json(await SafetyAndInterpreterService.createEmergencyRequest(req.appUser!.id, parsed.data));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/safety/requests/:id/acknowledge', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [reqRow] = await db.select().from(emergencyRequests).where(eq(emergencyRequests.id, id)).limit(1);
    if (!reqRow) {
      res.status(404).json({ error: 'Emergency alert not found' });
      return;
    }
    const isAllowed =
      reqRow.userId === req.appUser!.id ||
      req.appUser!.role === UserRole.Admin ||
      req.appUser!.role === UserRole.EmergencyContact;
    if (!isAllowed) {
      res.status(403).json({ error: 'Not authorized to acknowledge this emergency alert.' });
      return;
    }
    const [updated] = await db
      .update(emergencyRequests)
      .set({ status: 'acknowledged', acknowledgedByUserId: req.appUser!.id, acknowledgedAt: new Date() })
      .where(eq(emergencyRequests.id, id))
      .returning();
    res.json({ request: updated });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.get('/interpreters', optionalAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await SafetyAndInterpreterService.listInterpreters(req.appUser?.id));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/interpreters/bookings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = bookingCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete date, start/end times, and booking topic.' });
      return;
    }
    res.status(201).json({ booking: await SafetyAndInterpreterService.createBooking(req.appUser!.id, parsed.data) });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/interpreters/bookings/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await SafetyAndInterpreterService.cancelBooking(req.appUser!.id, Number(req.params.id), String(req.body?.reason ?? '')));
  } catch (err) {
    handleError(res, err);
  }
});

// --- Careers & Jobs (FR23, FR24) ---
apiRouter.get('/career', optionalAuth, async (req: AuthRequest, res) => {
  try {
    res.json(
      await CareerService.getCareerHub({
        q: typeof req.query['q'] === 'string' ? req.query['q'] : undefined,
        location: typeof req.query['location'] === 'string' ? req.query['location'] : undefined,
        userId: req.appUser?.id,
      }),
    );
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/career/lessons/:id/complete', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await CareerService.completeCareerLesson(req.appUser!.id, Number(req.params.id)));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/career/jobs/:id/save', requireAuth, async (req: AuthRequest, res) => {
  try {
    const jobId = Number(req.params.id);
    const [existing] = await db
      .select()
      .from(savedJobs)
      .where(and(eq(savedJobs.userId, req.appUser!.id), eq(savedJobs.jobId, jobId)))
      .limit(1);
    if (existing) {
      await db.delete(savedJobs).where(eq(savedJobs.id, existing.id));
      res.json({ jobId, saved: false });
      return;
    }
    await db.insert(savedJobs).values({ userId: req.appUser!.id, jobId });
    res.json({ jobId, saved: true });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/career/jobs/:id/apply', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = jobApplicationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please write a short cover note (at least 10 characters).' });
      return;
    }
    const jobId = Number(req.params.id);
    const [created] = await db
      .insert(jobApplications)
      .values({
        jobId,
        applicantUserId: req.appUser!.id,
        coverNote: parsed.data.coverNote,
        accessibilityRequest: parsed.data.accessibilityRequest || null,
        status: 'submitted',
      })
      .onConflictDoNothing()
      .returning();
    if (!created) {
      res.status(409).json({ error: 'You have already applied for this position.' });
      return;
    }
    res.status(201).json({ application: created });
  } catch (err) {
    handleError(res, err);
  }
});

// --- Admin Management & Moderation ---
apiRouter.get('/admin/overview', requireAuth, requireRoles(UserRole.Admin), async (req: AuthRequest, res) => {
  try {
    res.json(await AdminService.getDashboard());
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/admin/contributions/:id/review', requireAuth, requireRoles(UserRole.Admin), async (req: AuthRequest, res) => {
  try {
    const parsed = adminReviewSchema.safeParse(req.body);
    if (!parsed.success || (parsed.data.decision !== 'approved' && parsed.data.decision !== 'rejected')) {
      res.status(400).json({ error: 'Decision must be approved or rejected.' });
      return;
    }
    res.json(await AdminService.reviewContribution(req.appUser!.id, Number(req.params.id), parsed.data.decision, parsed.data.note));
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/admin/reports/:id/review', requireAuth, requireRoles(UserRole.Admin), async (req: AuthRequest, res) => {
  try {
    const parsed = adminReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid review decision' });
      return;
    }
    const status = parsed.data.decision === 'dismissed' ? 'dismissed' : 'resolved';
    await db
      .update(contentReports)
      .set({ status, resolutionNote: parsed.data.note })
      .where(eq(contentReports.id, Number(req.params.id)));
    res.json({ id: Number(req.params.id), status });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/admin/users/:id/role', requireAuth, requireRoles(UserRole.Admin), async (req: AuthRequest, res) => {
  try {
    const role = String(req.body?.role ?? UserRole.Learner);
    const approval = String(req.body?.roleApprovalStatus ?? 'approved');
    if (!Object.values(UserRole).includes(role as UserRole)) {
      res.status(400).json({ error: 'Invalid role' });
      return;
    }
    const [updated] = await db
      .update(users)
      .set({ role, roleApprovalStatus: approval, updatedAt: new Date() })
      .where(eq(users.id, Number(req.params.id)))
      .returning();
    res.json({ user: updated });
  } catch (err) {
    handleError(res, err);
  }
});

apiRouter.post('/admin/jobs', requireAuth, requireRoles(UserRole.Admin), async (req: AuthRequest, res) => {
  try {
    const parsed = jobCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all job listing fields.' });
      return;
    }
    const [created] = await db
      .insert(jobs)
      .values({ ...parsed.data, postedByUserId: req.appUser!.id, isActive: true })
      .returning();
    res.status(201).json({ job: created });
  } catch (err) {
    handleError(res, err);
  }
});
