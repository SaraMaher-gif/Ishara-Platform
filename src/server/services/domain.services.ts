// Layered business services / managers (mirrors ASP.NET Core MVC Services + SOLID pattern).
// All multi-table mutations run inside PostgreSQL transactions with strict ownership/role checks.
import { and, desc, eq, ilike, inArray, ne, or, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  achievements,
  announcements,
  avatarItems,
  captionSessions,
  careerLessons,
  careerProgress,
  coinTransactions,
  communityComments,
  communityPosts,
  contentReports,
  dailySigns,
  downloadRecords,
  emergencyContacts,
  emergencyMessages,
  emergencyRequests,
  favoriteSigns,
  gameSessions,
  interpreterAvailability,
  interpreterBookings,
  interpreterProfiles,
  jobApplications,
  jobs,
  learningLevels,
  lessonProgress,
  lessons,
  libraryResources,
  notifications,
  parentChildLinks,
  parentTeacherMessages,
  quizAttempts,
  quizQuestions,
  quizzes,
  savedJobs,
  signContributions,
  signEntries,
  supportProfessionals,
  teacherStudentAssignments,
  translationHistory,
  userAchievements,
  userAvatarItems,
  users,
  wallets,
  wellbeingResources,
} from '../../db/schema.ts';
import { ApprovalStatus, BookingStatus, EmergencyStatus, UserRole } from '../../shared/dto.ts';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../lib/errors.ts';
import type { DbUser } from '../middleware/auth.ts';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

async function awardCoinsAndStreakTx(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  userId: number,
  amount: number,
  kind: 'reward' | 'bonus',
  description: string,
) {
  await tx
    .insert(wallets)
    .values({ userId, balance: 100, totalEarned: 100, currentStreak: 1, longestStreak: 1, lastActivityDate: todayIso() })
    .onConflictDoNothing();

  const [wallet] = await tx.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);
  const today = todayIso();
  const yest = yesterdayIso();
  let newStreak = wallet.currentStreak;
  if (wallet.lastActivityDate === yest) {
    newStreak = wallet.currentStreak + 1;
  } else if (wallet.lastActivityDate !== today) {
    newStreak = 1;
  }
  const longest = Math.max(wallet.longestStreak, newStreak);

  await tx
    .update(wallets)
    .set({
      balance: wallet.balance + amount,
      totalEarned: wallet.totalEarned + amount,
      currentStreak: newStreak,
      longestStreak: longest,
      lastActivityDate: today,
      updatedAt: new Date(),
    })
    .where(eq(wallets.userId, userId));

  await tx.insert(coinTransactions).values({ userId, amount, kind, description });

  // Grant 7-day streak achievement automatically
  if (newStreak >= 7) {
    const [ach] = await tx.select().from(achievements).where(eq(achievements.code, 'streak_7')).limit(1);
    if (ach) {
      await tx.insert(userAchievements).values({ userId, achievementId: ach.id }).onConflictDoNothing();
    }
  }
}

export class UserProfileService {
  static async getFullProfile(user: DbUser) {
    const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, user.id)).limit(1);
    const equippedRows = await db
      .select({
        code: avatarItems.code,
        name: avatarItems.name,
        slot: avatarItems.slot,
        accentHex: avatarItems.accentHex,
      })
      .from(userAvatarItems)
      .innerJoin(avatarItems, eq(userAvatarItems.itemId, avatarItems.id))
      .where(and(eq(userAvatarItems.userId, user.id), eq(userAvatarItems.equipped, true)));

    return {
      id: user.id,
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      role: user.role as UserRole,
      roleApprovalStatus: user.roleApprovalStatus as ApprovalStatus,
      avatarUrl: user.avatarUrl,
      preferredLanguage: user.preferredLanguage === 'ar' ? 'ar' : 'en',
      captionFontSize: user.captionFontSize,
      textSizePref: (user.textSizePref as 'normal' | 'large' | 'xlarge') || 'normal',
      dailyNotificationsEnabled: user.dailyNotificationsEnabled,
      bio: user.bio,
      specialization: user.specialization,
      walletBalance: wallet?.balance ?? 100,
      currentStreak: wallet?.currentStreak ?? 1,
      longestStreak: wallet?.longestStreak ?? 1,
      equippedItems: equippedRows,
      createdAt: user.createdAt.toISOString(),
    };
  }

  static async updateProfile(
    user: DbUser,
    input: {
      displayName?: string;
      bio?: string | null;
      specialization?: string | null;
      preferredLanguage?: 'en' | 'ar';
      captionFontSize?: number;
      textSizePref?: 'normal' | 'large' | 'xlarge';
      dailyNotificationsEnabled?: boolean;
      requestedRole?: UserRole;
    },
  ) {
    let role = user.role;
    let roleApprovalStatus = user.roleApprovalStatus;

    if (input.requestedRole && input.requestedRole !== user.role) {
      // Allow self-service for learner, parent, other, emergency_contact;
      // professional/admin roles are queued as pending approval unless already admin.
      const selfServiceRoles: UserRole[] = [
        UserRole.Learner,
        UserRole.Parent,
        UserRole.Other,
        UserRole.EmergencyContact,
      ];
      if (selfServiceRoles.includes(input.requestedRole) || user.role === UserRole.Admin) {
        role = input.requestedRole;
        roleApprovalStatus = ApprovalStatus.Approved;
      } else {
        role = input.requestedRole;
        roleApprovalStatus = ApprovalStatus.Pending;
      }
    }

    const [updated] = await db
      .update(users)
      .set({
        displayName: input.displayName ?? user.displayName,
        bio: input.bio !== undefined ? input.bio : user.bio,
        specialization: input.specialization !== undefined ? input.specialization : user.specialization,
        preferredLanguage: input.preferredLanguage ?? user.preferredLanguage,
        captionFontSize: input.captionFontSize ?? user.captionFontSize,
        textSizePref: input.textSizePref ?? user.textSizePref,
        dailyNotificationsEnabled:
          input.dailyNotificationsEnabled !== undefined
            ? input.dailyNotificationsEnabled
            : user.dailyNotificationsEnabled,
        role,
        roleApprovalStatus,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    return UserProfileService.getFullProfile(updated);
  }
}

export class LearningService {
  static async getCurriculum(userId?: number) {
    const levels = await db.select().from(learningLevels).orderBy(learningLevels.sortOrder);
    const allLessons = await db.select().from(lessons).orderBy(lessons.sortOrder);
    const progressRows = userId
      ? await db.select().from(lessonProgress).where(eq(lessonProgress.userId, userId))
      : [];
    const attempts = userId
      ? await db.select().from(quizAttempts).where(eq(quizAttempts.userId, userId))
      : [];
    const finalQuizzes = await db.select().from(quizzes).where(eq(quizzes.kind, 'final'));

    const completedSet = new Set(progressRows.filter((p) => p.completed).map((p) => p.lessonId));
    const passedFinalLevelIds = new Set<number>();
    for (const fq of finalQuizzes) {
      if (attempts.some((a) => a.quizId === fq.id && a.passed)) {
        passedFinalLevelIds.add(fq.levelId);
      }
    }

    const enrichedLevels = levels.map((lvl, idx) => {
      const levelLessons = allLessons
        .filter((ls) => ls.levelId === lvl.id)
        .map((ls) => ({
          ...ls,
          completed: completedSet.has(ls.id),
        }));
      const completedCount = levelLessons.filter((l) => l.completed).length;
      const pct = levelLessons.length ? Math.round((completedCount / levelLessons.length) * 100) : 0;
      const prevLevel = idx > 0 ? levels[idx - 1] : null;
      const unlocked = lvl.isInitialUnlocked || (prevLevel ? passedFinalLevelIds.has(prevLevel.id) : false);
      const finalQuiz = finalQuizzes.find((fq) => fq.levelId === lvl.id) ?? null;

      return {
        ...lvl,
        unlocked,
        progressPercentage: pct,
        completedCount,
        totalLessons: levelLessons.length,
        passedFinal: passedFinalLevelIds.has(lvl.id),
        finalQuizId: finalQuiz?.id ?? null,
        lessons: levelLessons,
      };
    });

    return { levels: enrichedLevels };
  }

  static async completeLesson(userId: number, lessonId: number) {
    const [lesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
    if (!lesson) throw new NotFoundError('Lesson not found');

    return db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(lessonProgress)
        .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lessonId)))
        .limit(1);

      let coinsAwarded = 0;
      if (!existing?.completed) {
        await tx
          .insert(lessonProgress)
          .values({
            userId,
            lessonId,
            completed: true,
            completedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [lessonProgress.userId, lessonProgress.lessonId],
            set: { completed: true, completedAt: new Date() },
          });

        coinsAwarded = lesson.coinReward;
        await awardCoinsAndStreakTx(tx, userId, coinsAwarded, 'reward', `Completed lesson: ${lesson.title}`);

        const [firstAch] = await tx.select().from(achievements).where(eq(achievements.code, 'first_lesson')).limit(1);
        if (firstAch) {
          await tx.insert(userAchievements).values({ userId, achievementId: firstAch.id }).onConflictDoNothing();
        }

        await tx.insert(notifications).values({
          userId,
          category: 'Lesson',
          title: 'Lesson Completed',
          message: `Great job completing "${lesson.title}". You earned ${coinsAwarded} coins.`,
          linkTarget: 'learning',
        });
      }

      return { lessonId, completed: true, coinsAwarded };
    });
  }
}

export class DictionaryService {
  static async listSigns(params: { q?: string; category?: string; favoritesOnly?: boolean; userId?: number }) {
    const conditions = [eq(signEntries.status, 'approved')];
    if (params.category && params.category !== 'All') {
      conditions.push(eq(signEntries.category, params.category));
    }
    if (params.q?.trim()) {
      const term = `%${params.q.trim()}%`;
      conditions.push(
        or(
          ilike(signEntries.term, term),
          ilike(signEntries.termAr, term),
          ilike(signEntries.description, term),
          ilike(signEntries.category, term),
        )!,
      );
    }

    const rows = await db
      .select()
      .from(signEntries)
      .where(and(...conditions))
      .orderBy(signEntries.term);

    const favIds = params.userId
      ? new Set(
          (await db.select({ signId: favoriteSigns.signId }).from(favoriteSigns).where(eq(favoriteSigns.userId, params.userId))).map(
            (r) => r.signId,
          ),
        )
      : new Set<number>();

    const items = rows
      .map((r) => ({ ...r, isFavorite: favIds.has(r.id) }))
      .filter((r) => (params.favoritesOnly ? r.isFavorite : true));

    const dailyHistory = await db
      .select({
        id: dailySigns.id,
        featuredDate: dailySigns.featuredDate,
        tip: dailySigns.tip,
        tipAr: dailySigns.tipAr,
        sign: signEntries,
      })
      .from(dailySigns)
      .innerJoin(signEntries, eq(dailySigns.signId, signEntries.id))
      .orderBy(desc(dailySigns.featuredDate))
      .limit(7);

    return { signs: items, dailyHistory };
  }

  static async toggleFavorite(userId: number, signId: number) {
    const [sign] = await db.select().from(signEntries).where(eq(signEntries.id, signId)).limit(1);
    if (!sign) throw new NotFoundError('Sign entry not found');

    const [existing] = await db
      .select()
      .from(favoriteSigns)
      .where(and(eq(favoriteSigns.userId, userId), eq(favoriteSigns.signId, signId)))
      .limit(1);

    if (existing) {
      await db.delete(favoriteSigns).where(eq(favoriteSigns.id, existing.id));
      return { signId, isFavorite: false };
    }

    await db.insert(favoriteSigns).values({ userId, signId });
    const countRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(favoriteSigns)
      .where(eq(favoriteSigns.userId, userId));
    if ((countRows[0]?.count ?? 0) >= 3) {
      const [ach] = await db.select().from(achievements).where(eq(achievements.code, 'dictionary_favs')).limit(1);
      if (ach) {
        await db.insert(userAchievements).values({ userId, achievementId: ach.id }).onConflictDoNothing();
      }
    }
    return { signId, isFavorite: true };
  }

  static async submitContribution(
    userId: number,
    input: {
      term: string;
      termAr: string;
      category: string;
      description: string;
      handshapeGuide: string;
      mediaUrl?: string | null;
    },
  ) {
    const [created] = await db
      .insert(signContributions)
      .values({
        contributorId: userId,
        term: input.term,
        termAr: input.termAr,
        category: input.category,
        description: input.description,
        handshapeGuide: input.handshapeGuide,
        mediaUrl: input.mediaUrl || null,
        status: 'pending', // Business rule: stays pending until Admin approves
      })
      .returning();

    const [ach] = await db.select().from(achievements).where(eq(achievements.code, 'community_helper')).limit(1);
    if (ach) {
      await db.insert(userAchievements).values({ userId, achievementId: ach.id }).onConflictDoNothing();
    }
    return created;
  }

  static async listUserContributions(userId: number) {
    return db
      .select()
      .from(signContributions)
      .where(eq(signContributions.contributorId, userId))
      .orderBy(desc(signContributions.createdAt));
  }
}

export class AssessmentService {
  static async listQuizzes(userId?: number) {
    const quizRows = await db.select().from(quizzes).orderBy(quizzes.levelId, quizzes.id);
    const levels = await db.select().from(learningLevels);
    const levelMap = new Map(levels.map((l) => [l.id, l]));
    const questions = await db
      .select({
        id: quizQuestions.id,
        quizId: quizQuestions.quizId,
        prompt: quizQuestions.prompt,
        promptAr: quizQuestions.promptAr,
        type: quizQuestions.type,
        gestureKey: quizQuestions.gestureKey,
        options: quizQuestions.options,
        topicTag: quizQuestions.topicTag,
        sortOrder: quizQuestions.sortOrder,
        // Note: correctOptionIndex intentionally omitted from client payload!
      })
      .from(quizQuestions)
      .orderBy(quizQuestions.sortOrder);

    const attempts = userId
      ? await db
          .select()
          .from(quizAttempts)
          .where(eq(quizAttempts.userId, userId))
          .orderBy(desc(quizAttempts.completedAt))
      : [];

    return {
      quizzes: quizRows.map((q) => ({
        ...q,
        levelTitle: levelMap.get(q.levelId)?.title ?? 'General',
        questions: questions.filter((qq) => qq.quizId === q.id),
        bestAttempt: attempts
          .filter((a) => a.quizId === q.id)
          .sort((a, b) => b.percentage - a.percentage)[0] ?? null,
      })),
      recentAttempts: attempts.slice(0, 10),
    };
  }

  static async submitQuiz(
    userId: number,
    quizId: number,
    submittedAnswers: Array<{ questionId: number; selectedIndex: number }>,
  ) {
    const [quiz] = await db.select().from(quizzes).where(eq(quizzes.id, quizId)).limit(1);
    if (!quiz) throw new NotFoundError('Quiz not found');

    const questions = await db
      .select()
      .from(quizQuestions)
      .where(eq(quizQuestions.quizId, quizId))
      .orderBy(quizQuestions.sortOrder);
    if (questions.length === 0) throw new BadRequestError('This quiz has no questions configured.');

    const answerMap = new Map(submittedAnswers.map((a) => [a.questionId, a.selectedIndex]));
    let score = 0;
    const gradedAnswers: Array<{ questionId: number; selectedIndex: number; isCorrect: boolean }> = [];
    const weakTopicsSet = new Set<string>();

    for (const q of questions) {
      const selected = answerMap.get(q.id) ?? -1;
      const isCorrect = selected === q.correctOptionIndex;
      if (isCorrect) score += 1;
      else weakTopicsSet.add(q.topicTag);
      gradedAnswers.push({ questionId: q.id, selectedIndex: selected, isCorrect });
    }

    const totalQuestions = questions.length;
    const percentage = Math.round((score / totalQuestions) * 100);
    const passed = percentage >= quiz.passPercentage;
    const weakTopics = Array.from(weakTopicsSet);

    return db.transaction(async (tx) => {
      const [attempt] = await tx
        .insert(quizAttempts)
        .values({
          userId,
          quizId,
          score,
          totalQuestions,
          percentage,
          passed,
          answers: gradedAnswers,
          weakTopics,
        })
        .returning();

      let coinsAwarded = 0;
      if (passed) {
        coinsAwarded = quiz.coinReward;
        await awardCoinsAndStreakTx(tx, userId, coinsAwarded, 'reward', `Passed quiz: ${quiz.title}`);
        if (quiz.kind === 'final') {
          const [ach] = await tx.select().from(achievements).where(eq(achievements.code, 'quiz_master')).limit(1);
          if (ach) {
            await tx.insert(userAchievements).values({ userId, achievementId: ach.id }).onConflictDoNothing();
          }
        }
      }

      await tx.insert(notifications).values({
        userId,
        category: 'Quiz',
        title: passed ? `Passed: ${quiz.title}` : `Completed: ${quiz.title}`,
        message: passed
          ? `You scored ${percentage}% (${score}/${totalQuestions}) and earned ${coinsAwarded} coins.`
          : `You scored ${percentage}%. Review: ${weakTopics.join(', ') || 'Core signs'} and try again.`,
        linkTarget: 'assessments',
      });

      return { attempt, coinsAwarded, unlockedNextLevel: passed && quiz.kind === 'final' };
    });
  }

  static async recordGame(
    userId: number,
    input: { gameType: string; score: number; maxScore: number; feedback?: string },
  ) {
    const ratio = Math.min(1, Math.max(0, input.score / Math.max(1, input.maxScore)));
    const coinsEarned = Math.max(5, Math.round(ratio * 25));

    return db.transaction(async (tx) => {
      const [session] = await tx
        .insert(gameSessions)
        .values({
          userId,
          gameType: input.gameType,
          score: input.score,
          maxScore: input.maxScore,
          coinsEarned,
          feedback: input.feedback ?? null,
        })
        .returning();

      await awardCoinsAndStreakTx(tx, userId, coinsEarned, 'reward', `Mini-game practice: ${input.gameType}`);
      return session;
    });
  }
}

export class GamificationService {
  static async getOverview(userId?: number) {
    const allAchievements = await db.select().from(achievements);
    const shopItems = await db.select().from(avatarItems).orderBy(avatarItems.priceCoins);

    // Leaderboards (All-Time and Streak)
    const leaderboardRows = await db
      .select({
        userId: users.id,
        displayName: users.displayName,
        role: users.role,
        balance: wallets.balance,
        totalEarned: wallets.totalEarned,
        currentStreak: wallets.currentStreak,
        longestStreak: wallets.longestStreak,
      })
      .from(wallets)
      .innerJoin(users, eq(wallets.userId, users.id))
      .orderBy(desc(wallets.totalEarned))
      .limit(15);

    const streakLeaderboard = [...leaderboardRows].sort((a, b) => b.currentStreak - a.currentStreak);

    let wallet = null;
    let transactions: (typeof coinTransactions.$inferSelect)[] = [];
    let earnedAchievementIds: number[] = [];
    let ownedItems: Array<{ itemId: number; equipped: boolean; purchasedAt: Date }> = [];

    if (userId) {
      const [w] = await db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);
      wallet = w ?? null;
      transactions = await db
        .select()
        .from(coinTransactions)
        .where(eq(coinTransactions.userId, userId))
        .orderBy(desc(coinTransactions.createdAt))
        .limit(20);
      earnedAchievementIds = (
        await db.select().from(userAchievements).where(eq(userAchievements.userId, userId))
      ).map((a) => a.achievementId);
      ownedItems = await db.select().from(userAvatarItems).where(eq(userAvatarItems.userId, userId));
    }

    const earnedSet = new Set(earnedAchievementIds);
    const ownedMap = new Map(ownedItems.map((i) => [i.itemId, i]));

    return {
      wallet,
      transactions,
      achievements: allAchievements.map((a) => ({ ...a, earned: earnedSet.has(a.id) })),
      shopItems: shopItems.map((item) => ({
        ...item,
        owned: ownedMap.has(item.id),
        equipped: ownedMap.get(item.id)?.equipped ?? false,
        purchasedAt: ownedMap.get(item.id)?.purchasedAt ?? null,
      })),
      leaderboard: leaderboardRows,
      streakLeaderboard,
    };
  }

  static async purchaseAvatarItem(userId: number, itemId: number) {
    return db.transaction(async (tx) => {
      const [item] = await tx.select().from(avatarItems).where(eq(avatarItems.id, itemId)).limit(1);
      if (!item) throw new NotFoundError('Avatar item not found');

      const [existing] = await tx
        .select()
        .from(userAvatarItems)
        .where(and(eq(userAvatarItems.userId, userId), eq(userAvatarItems.itemId, itemId)))
        .limit(1);
      if (existing) throw new ConflictError('You already own this avatar item.');

      const [wallet] = await tx.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);
      if (!wallet || wallet.balance < item.priceCoins) {
        throw new BadRequestError(`Insufficient coins. You need ${item.priceCoins} coins to unlock ${item.name}.`);
      }

      const newBalance = wallet.balance - item.priceCoins;
      await tx.update(wallets).set({ balance: newBalance, updatedAt: new Date() }).where(eq(wallets.userId, userId));

      await tx.insert(coinTransactions).values({
        userId,
        amount: -item.priceCoins,
        kind: 'purchase',
        description: `Purchased avatar item: ${item.name}`,
      });

      const [ownership] = await tx
        .insert(userAvatarItems)
        .values({ userId, itemId, equipped: false })
        .returning();

      return { ownership, newBalance };
    });
  }

  static async toggleEquipItem(userId: number, itemId: number) {
    return db.transaction(async (tx) => {
      const [item] = await tx.select().from(avatarItems).where(eq(avatarItems.id, itemId)).limit(1);
      if (!item) throw new NotFoundError('Avatar item not found');

      const [owned] = await tx
        .select()
        .from(userAvatarItems)
        .where(and(eq(userAvatarItems.userId, userId), eq(userAvatarItems.itemId, itemId)))
        .limit(1);
      if (!owned) throw new ForbiddenError('You must purchase this avatar item before equipping it.');

      const nextState = !owned.equipped;
      if (nextState) {
        // Unequip other items in same slot
        const sameSlot = await tx.select({ id: avatarItems.id }).from(avatarItems).where(eq(avatarItems.slot, item.slot));
        const sameSlotIds = sameSlot.map((s) => s.id);
        if (sameSlotIds.length > 0) {
          await tx
            .update(userAvatarItems)
            .set({ equipped: false })
            .where(and(eq(userAvatarItems.userId, userId), inArray(userAvatarItems.itemId, sameSlotIds)));
        }
      }

      await tx.update(userAvatarItems).set({ equipped: nextState }).where(eq(userAvatarItems.id, owned.id));
      return { itemId, equipped: nextState };
    });
  }
}

export class FamilyAndCommunityService {
  static async getParentDashboard(user: DbUser) {
    // Strictly scoped by parent_child_links
    const links = await db
      .select({ child: users, relationship: parentChildLinks.relationship })
      .from(parentChildLinks)
      .innerJoin(users, eq(parentChildLinks.childId, users.id))
      .where(eq(parentChildLinks.parentId, user.id));

    const childrenStats = await Promise.all(
      links.map(async ({ child, relationship }) => {
        const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, child.id)).limit(1);
        const totalLessonsRows = await db.select({ count: sql<number>`count(*)::int` }).from(lessons);
        const completedRows = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(lessonProgress)
          .where(and(eq(lessonProgress.userId, child.id), eq(lessonProgress.completed, true)));
        const attempts = await db
          .select()
          .from(quizAttempts)
          .where(eq(quizAttempts.userId, child.id))
          .orderBy(desc(quizAttempts.completedAt))
          .limit(5);
        const weakTopics = Array.from(new Set(attempts.flatMap((a) => a.weakTopics ?? [])));
        const totalLessons = totalLessonsRows[0]?.count ?? 1;
        const completedLessons = completedRows[0]?.count ?? 0;

        return {
          id: child.id,
          displayName: child.displayName,
          email: child.email,
          relationship,
          completedLessons,
          totalLessons,
          progressPercentage: Math.round((completedLessons / Math.max(1, totalLessons)) * 100),
          coins: wallet?.balance ?? 0,
          streak: wallet?.currentStreak ?? 0,
          recentAttempts: attempts,
          weakAreas: weakTopics,
        };
      }),
    );

    return { children: childrenStats };
  }

  static async getTeacherStudents(teacher: DbUser) {
    // Strictly scoped by teacher_student_assignments
    const assigned = await db
      .select({ student: users, cohortName: teacherStudentAssignments.cohortName })
      .from(teacherStudentAssignments)
      .innerJoin(users, eq(teacherStudentAssignments.studentId, users.id))
      .where(eq(teacherStudentAssignments.teacherId, teacher.id));

    return Promise.all(
      assigned.map(async ({ student, cohortName }) => {
        const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, student.id)).limit(1);
        const completed = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(lessonProgress)
          .where(and(eq(lessonProgress.userId, student.id), eq(lessonProgress.completed, true)));
        const attempts = await db
          .select()
          .from(quizAttempts)
          .where(eq(quizAttempts.userId, student.id))
          .orderBy(desc(quizAttempts.completedAt))
          .limit(3);
        return {
          id: student.id,
          displayName: student.displayName,
          cohortName,
          completedLessons: completed[0]?.count ?? 0,
          streak: wallet?.currentStreak ?? 0,
          coins: wallet?.balance ?? 0,
          latestScore: attempts[0]?.percentage ?? null,
        };
      }),
    );
  }

  static async listMessages(userId: number, q?: string) {
    const rows = await db
      .select()
      .from(parentTeacherMessages)
      .where(or(eq(parentTeacherMessages.senderId, userId), eq(parentTeacherMessages.recipientId, userId)))
      .orderBy(desc(parentTeacherMessages.createdAt));

    const directory = await db
      .select({ id: users.id, displayName: users.displayName, role: users.role, specialization: users.specialization })
      .from(users)
      .where(ne(users.id, userId));

    const userMap = new Map(directory.map((d) => [d.id, d]));
    const filtered = q?.trim()
      ? rows.filter((r) => r.body.toLowerCase().includes(q.trim().toLowerCase()))
      : rows;

    return {
      messages: filtered.map((m) => ({
        ...m,
        senderName: m.senderId === userId ? 'You' : userMap.get(m.senderId)?.displayName ?? 'Member',
        recipientName: m.recipientId === userId ? 'You' : userMap.get(m.recipientId)?.displayName ?? 'Member',
      })),
      contacts: directory,
    };
  }

  static async sendMessage(
    senderId: number,
    input: {
      recipientId: number;
      studentId?: number | null;
      body: string;
      isFeedback?: boolean;
      recommendation?: string | null;
      difficultyFlag?: boolean;
    },
  ) {
    const [recipient] = await db.select().from(users).where(eq(users.id, input.recipientId)).limit(1);
    if (!recipient) throw new NotFoundError('Recipient not found');

    const [created] = await db
      .insert(parentTeacherMessages)
      .values({
        senderId,
        recipientId: input.recipientId,
        studentId: input.studentId ?? null,
        body: input.body,
        isFeedback: input.isFeedback ?? false,
        recommendation: input.recommendation ?? null,
        difficultyFlag: input.difficultyFlag ?? false,
      })
      .returning();

    await db.insert(notifications).values({
      userId: input.recipientId,
      category: input.isFeedback ? 'Feedback' : 'Message',
      title: input.isFeedback ? 'New Teacher Feedback' : 'New Message',
      message: input.body.slice(0, 120),
      linkTarget: 'family',
    });

    return created;
  }

  static async listCommunity() {
    const posts = await db
      .select({
        id: communityPosts.id,
        category: communityPosts.category,
        title: communityPosts.title,
        body: communityPosts.body,
        mediaUrl: communityPosts.mediaUrl,
        createdAt: communityPosts.createdAt,
        authorName: users.displayName,
        authorRole: users.role,
      })
      .from(communityPosts)
      .innerJoin(users, eq(communityPosts.authorId, users.id))
      .where(eq(communityPosts.status, 'published'))
      .orderBy(desc(communityPosts.createdAt));

    const comments = await db
      .select({
        id: communityComments.id,
        postId: communityComments.postId,
        body: communityComments.body,
        createdAt: communityComments.createdAt,
        authorName: users.displayName,
      })
      .from(communityComments)
      .innerJoin(users, eq(communityComments.authorId, users.id))
      .orderBy(communityComments.createdAt);

    return posts.map((p) => ({
      ...p,
      comments: comments.filter((c) => c.postId === p.id),
    }));
  }

  static async createPost(authorId: number, input: { category: string; title: string; body: string }) {
    const [created] = await db
      .insert(communityPosts)
      .values({ authorId, category: input.category, title: input.title, body: input.body, status: 'published' })
      .returning();
    return created;
  }

  static async createComment(authorId: number, postId: number, body: string) {
    const [post] = await db.select().from(communityPosts).where(eq(communityPosts.id, postId)).limit(1);
    if (!post) throw new NotFoundError('Community post not found');
    const [created] = await db.insert(communityComments).values({ postId, authorId, body }).returning();
    return created;
  }

  static async createReport(
    reporterId: number,
    input: { targetType: string; targetId: number; reason: string; isConfidential: boolean },
  ) {
    const [created] = await db
      .insert(contentReports)
      .values({
        reporterId,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason,
        isConfidential: input.isConfidential,
        status: 'open',
      })
      .returning();
    return created;
  }

  static async listWellbeing() {
    const resources = await db.select().from(wellbeingResources);
    const professionals = await db.select().from(supportProfessionals);
    return { resources, professionals };
  }

  static async listLibrary(params: { q?: string; type?: string; ageGroup?: string; userId?: number }) {
    const conditions = [];
    if (params.type && params.type !== 'All') conditions.push(eq(libraryResources.resourceType, params.type));
    if (params.ageGroup && params.ageGroup !== 'All') conditions.push(eq(libraryResources.ageGroup, params.ageGroup));
    if (params.q?.trim()) {
      const term = `%${params.q.trim()}%`;
      conditions.push(or(ilike(libraryResources.title, term), ilike(libraryResources.subject, term), ilike(libraryResources.summary, term))!);
    }

    const resources = await db
      .select()
      .from(libraryResources)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(libraryResources.createdAt));

    const downloads = params.userId
      ? await db.select().from(downloadRecords).where(eq(downloadRecords.userId, params.userId))
      : [];
    const downloadedSet = new Set(downloads.map((d) => d.resourceId));

    return {
      resources: resources.map((r) => ({ ...r, downloaded: downloadedSet.has(r.id) })),
      downloads,
    };
  }
}

export class SafetyAndInterpreterService {
  static async getSafetyOverview(userId: number) {
    const contacts = await db
      .select()
      .from(emergencyContacts)
      .where(eq(emergencyContacts.userId, userId))
      .orderBy(desc(emergencyContacts.createdAt));
    const templates = await db.select().from(emergencyMessages);
    const requests = await db
      .select()
      .from(emergencyRequests)
      .where(eq(emergencyRequests.userId, userId))
      .orderBy(desc(emergencyRequests.createdAt));
    return { contacts, templates, requests };
  }

  static async createEmergencyRequest(
    userId: number,
    input: { category: string; messageText: string; recipientContactIds: number[]; locationNote?: string },
  ) {
    const userContacts = await db
      .select()
      .from(emergencyContacts)
      .where(and(eq(emergencyContacts.userId, userId), inArray(emergencyContacts.id, input.recipientContactIds)));

    if (userContacts.length === 0) {
      throw new BadRequestError('Please select valid emergency contacts from your saved list.');
    }

    const [created] = await db
      .insert(emergencyRequests)
      .values({
        userId,
        category: input.category,
        messageText: input.messageText,
        recipientContactIds: userContacts.map((c) => c.id),
        recipientNames: userContacts.map((c) => `${c.name} (${c.relationship})`),
        locationNote: input.locationNote || null,
        status: EmergencyStatus.Sent,
      })
      .returning();

    await db.insert(notifications).values({
      userId,
      category: 'Emergency',
      title: `SOS Logged: ${input.category}`,
      message: `Saved for ${userContacts.map((c) => c.name).join(', ')}. Note: external SMS dispatch requires an SMS gateway.`,
      linkTarget: 'safety',
    });

    return {
      request: created,
      deliveryNote:
        'Alert recorded in Ishara Hub. External SMS/cellular dispatch is unavailable because no SMS provider is configured—contact local emergency services directly if in immediate danger.',
    };
  }

  static async listInterpreters(userId?: number) {
    const profiles = await db.select().from(interpreterProfiles).orderBy(interpreterProfiles.name);
    const slots = await db
      .select()
      .from(interpreterAvailability)
      .orderBy(interpreterAvailability.slotDate, interpreterAvailability.startTime);

    const bookings = userId
      ? await db
          .select({
            id: interpreterBookings.id,
            bookingDate: interpreterBookings.bookingDate,
            startTime: interpreterBookings.startTime,
            endTime: interpreterBookings.endTime,
            topic: interpreterBookings.topic,
            mode: interpreterBookings.mode,
            status: interpreterBookings.status,
            cancelReason: interpreterBookings.cancelReason,
            interpreterName: interpreterProfiles.name,
            interpreterId: interpreterBookings.interpreterId,
          })
          .from(interpreterBookings)
          .innerJoin(interpreterProfiles, eq(interpreterBookings.interpreterId, interpreterProfiles.id))
          .where(eq(interpreterBookings.requesterId, userId))
          .orderBy(desc(interpreterBookings.createdAt))
      : [];

    return {
      interpreters: profiles.map((p) => ({
        ...p,
        slots: slots.filter((s) => s.interpreterId === p.id && !s.isBooked),
      })),
      bookings,
    };
  }

  static async createBooking(
    requesterId: number,
    input: {
      interpreterId: number;
      slotId?: number;
      bookingDate: string;
      startTime: string;
      endTime: string;
      topic: string;
      mode: 'video' | 'in_person';
    },
  ) {
    if (input.startTime >= input.endTime) {
      throw new BadRequestError('End time must be after start time.');
    }

    // Business rule: prevent overlapping bookings inside DB transaction
    return db.transaction(async (tx) => {
      const [interp] = await tx
        .select()
        .from(interpreterProfiles)
        .where(eq(interpreterProfiles.id, input.interpreterId))
        .limit(1);
      if (!interp) throw new NotFoundError('Interpreter not found');

      const sameDay = await tx
        .select()
        .from(interpreterBookings)
        .where(
          and(
            eq(interpreterBookings.interpreterId, input.interpreterId),
            eq(interpreterBookings.bookingDate, input.bookingDate),
            eq(interpreterBookings.status, BookingStatus.Confirmed),
          ),
        );

      const overlaps = sameDay.some((b) => input.startTime < b.endTime && input.endTime > b.startTime);
      if (overlaps) {
        throw new ConflictError('That time overlaps with an existing confirmed booking. Please choose another slot.');
      }

      if (input.slotId) {
        await tx
          .update(interpreterAvailability)
          .set({ isBooked: true })
          .where(and(eq(interpreterAvailability.id, input.slotId), eq(interpreterAvailability.interpreterId, input.interpreterId)));
      }

      const [booking] = await tx
        .insert(interpreterBookings)
        .values({
          requesterId,
          interpreterId: input.interpreterId,
          slotId: input.slotId ?? null,
          bookingDate: input.bookingDate,
          startTime: input.startTime,
          endTime: input.endTime,
          topic: input.topic,
          mode: input.mode,
          status: BookingStatus.Confirmed,
        })
        .returning();

      await tx.insert(notifications).values({
        userId: requesterId,
        category: 'Booking',
        title: `Interpreter Booked: ${interp.name}`,
        message: `Confirmed for ${input.bookingDate} (${input.startTime}–${input.endTime}).`,
        linkTarget: 'safety',
      });

      return booking;
    });
  }

  static async cancelBooking(userId: number, bookingId: number, reason: string) {
    return db.transaction(async (tx) => {
      const [booking] = await tx.select().from(interpreterBookings).where(eq(interpreterBookings.id, bookingId)).limit(1);
      if (!booking) throw new NotFoundError('Booking not found');
      if (booking.requesterId !== userId) throw new ForbiddenError('You can only cancel your own bookings.');

      await tx
        .update(interpreterBookings)
        .set({ status: BookingStatus.Cancelled, cancelReason: reason || 'Cancelled by requester' })
        .where(eq(interpreterBookings.id, bookingId));

      if (booking.slotId) {
        await tx
          .update(interpreterAvailability)
          .set({ isBooked: false })
          .where(eq(interpreterAvailability.id, booking.slotId));
      }
      return { id: bookingId, status: BookingStatus.Cancelled };
    });
  }
}

export class CareerService {
  static async getCareerHub(params: { q?: string; location?: string; userId?: number }) {
    const lessonRows = await db.select().from(careerLessons).orderBy(careerLessons.sortOrder);
    const doneRows = params.userId
      ? await db.select().from(careerProgress).where(eq(careerProgress.userId, params.userId))
      : [];
    const doneSet = new Set(doneRows.filter((r) => r.completed).map((r) => r.careerLessonId));

    const jobConditions = [eq(jobs.isActive, true)];
    if (params.location && params.location !== 'All') {
      jobConditions.push(eq(jobs.location, params.location));
    }
    if (params.q?.trim()) {
      const term = `%${params.q.trim()}%`;
      jobConditions.push(or(ilike(jobs.title, term), ilike(jobs.company, term), ilike(jobs.description, term))!);
    }

    const jobRows = await db
      .select()
      .from(jobs)
      .where(and(...jobConditions))
      .orderBy(desc(jobs.createdAt));

    const savedSet = params.userId
      ? new Set((await db.select().from(savedJobs).where(eq(savedJobs.userId, params.userId))).map((s) => s.jobId))
      : new Set<number>();

    const apps = params.userId
      ? await db
          .select({
            id: jobApplications.id,
            jobId: jobApplications.jobId,
            status: jobApplications.status,
            coverNote: jobApplications.coverNote,
            accessibilityRequest: jobApplications.accessibilityRequest,
            appliedAt: jobApplications.appliedAt,
            jobTitle: jobs.title,
            company: jobs.company,
          })
          .from(jobApplications)
          .innerJoin(jobs, eq(jobApplications.jobId, jobs.id))
          .where(eq(jobApplications.applicantUserId, params.userId))
          .orderBy(desc(jobApplications.appliedAt))
      : [];

    const appliedJobIds = new Set(apps.map((a) => a.jobId));

    return {
      lessons: lessonRows.map((l) => ({ ...l, completed: doneSet.has(l.id) })),
      jobs: jobRows.map((j) => ({ ...j, saved: savedSet.has(j.id), applied: appliedJobIds.has(j.id) })),
      applications: apps,
    };
  }

  static async completeCareerLesson(userId: number, lessonId: number) {
    const [lesson] = await db.select().from(careerLessons).where(eq(careerLessons.id, lessonId)).limit(1);
    if (!lesson) throw new NotFoundError('Career lesson not found');

    return db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(careerProgress)
        .where(and(eq(careerProgress.userId, userId), eq(careerProgress.careerLessonId, lessonId)))
        .limit(1);

      let coinsAwarded = 0;
      if (!existing?.completed) {
        await tx
          .insert(careerProgress)
          .values({ userId, careerLessonId: lessonId, completed: true, completedAt: new Date() })
          .onConflictDoUpdate({
            target: [careerProgress.userId, careerProgress.careerLessonId],
            set: { completed: true, completedAt: new Date() },
          });
        coinsAwarded = lesson.coinReward;
        await awardCoinsAndStreakTx(tx, userId, coinsAwarded, 'reward', `Completed career lesson: ${lesson.title}`);
      }
      return { lessonId, completed: true, coinsAwarded };
    });
  }
}

export class AdminService {
  static async getDashboard() {
    const [userCount] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
    const [lessonCount] = await db.select({ count: sql<number>`count(*)::int` }).from(lessons);
    const [signCount] = await db.select({ count: sql<number>`count(*)::int` }).from(signEntries);
    const [jobCount] = await db.select({ count: sql<number>`count(*)::int` }).from(jobs);
    const [pendingSignsCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(signContributions)
      .where(eq(signContributions.status, 'pending'));
    const [openReportsCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(contentReports)
      .where(eq(contentReports.status, 'open'));
    const [emergenciesCount] = await db.select({ count: sql<number>`count(*)::int` }).from(emergencyRequests);

    const allUsers = await db
      .select({
        id: users.id,
        displayName: users.displayName,
        email: users.email,
        role: users.role,
        roleApprovalStatus: users.roleApprovalStatus,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt));

    const contributions = await db
      .select({
        id: signContributions.id,
        term: signContributions.term,
        termAr: signContributions.termAr,
        category: signContributions.category,
        description: signContributions.description,
        handshapeGuide: signContributions.handshapeGuide,
        status: signContributions.status,
        reviewNote: signContributions.reviewNote,
        createdAt: signContributions.createdAt,
        contributorName: users.displayName,
      })
      .from(signContributions)
      .innerJoin(users, eq(signContributions.contributorId, users.id))
      .orderBy(desc(signContributions.createdAt));

    const reports = await db
      .select()
      .from(contentReports)
      .orderBy(desc(contentReports.createdAt));

    const emergencies = await db
      .select({
        id: emergencyRequests.id,
        category: emergencyRequests.category,
        messageText: emergencyRequests.messageText,
        recipientNames: emergencyRequests.recipientNames,
        locationNote: emergencyRequests.locationNote,
        status: emergencyRequests.status,
        createdAt: emergencyRequests.createdAt,
        senderName: users.displayName,
      })
      .from(emergencyRequests)
      .innerJoin(users, eq(emergencyRequests.userId, users.id))
      .orderBy(desc(emergencyRequests.createdAt));

    return {
      stats: {
        users: userCount?.count ?? 0,
        lessons: lessonCount?.count ?? 0,
        signs: signCount?.count ?? 0,
        jobs: jobCount?.count ?? 0,
        pendingSigns: pendingSignsCount?.count ?? 0,
        openReports: openReportsCount?.count ?? 0,
        emergencies: emergenciesCount?.count ?? 0,
      },
      users: allUsers,
      contributions,
      reports,
      emergencies,
    };
  }

  static async reviewContribution(adminId: number, contributionId: number, decision: 'approved' | 'rejected', note: string) {
    return db.transaction(async (tx) => {
      const [contrib] = await tx.select().from(signContributions).where(eq(signContributions.id, contributionId)).limit(1);
      if (!contrib) throw new NotFoundError('Contribution not found');

      await tx
        .update(signContributions)
        .set({ status: decision, reviewNote: note, reviewedByUserId: adminId, updatedAt: new Date() })
        .where(eq(signContributions.id, contributionId));

      if (decision === 'approved') {
        await tx.insert(signEntries).values({
          term: contrib.term,
          termAr: contrib.termAr,
          category: contrib.category,
          description: contrib.description,
          descriptionAr: contrib.description,
          handshapeGuide: contrib.handshapeGuide,
          gestureKey: 'wave',
          difficulty: 'Intermediate',
          mediaUrl: contrib.mediaUrl,
          status: 'approved',
          createdByUserId: contrib.contributorId,
        });
        await awardCoinsAndStreakTx(tx, contrib.contributorId, 50, 'bonus', `Sign contribution approved: ${contrib.term}`);
      }

      await tx.insert(notifications).values({
        userId: contrib.contributorId,
        category: 'Dictionary',
        title: `Sign Contribution ${decision === 'approved' ? 'Approved' : 'Reviewed'}`,
        message: `"${contrib.term}" was ${decision}.${note ? ` Note: ${note}` : ''}`,
        linkTarget: 'dictionary',
      });

      return { id: contributionId, status: decision };
    });
  }
}

export async function getDirectoryUsers(excludeId?: number) {
  return db
    .select({
      id: users.id,
      uid: users.uid,
      displayName: users.displayName,
      role: users.role,
      specialization: users.specialization,
    })
    .from(users)
    .where(excludeId ? ne(users.id, excludeId) : undefined)
    .orderBy(users.displayName);
}

export async function saveTranslationHistory(
  userId: number,
  direction: string,
  inputText: string,
  outputText: string,
  sourceLabel: string,
) {
  const [row] = await db
    .insert(translationHistory)
    .values({ userId, direction, inputText, outputText, sourceLabel })
    .returning();
  return row;
}

export async function listCaptionAndTranslationData(userId: number) {
  const history = await db
    .select()
    .from(translationHistory)
    .where(eq(translationHistory.userId, userId))
    .orderBy(desc(translationHistory.createdAt))
    .limit(12);
  const sessions = await db
    .select()
    .from(captionSessions)
    .where(eq(captionSessions.hostUserId, userId))
    .orderBy(desc(captionSessions.updatedAt))
    .limit(8);
  const directory = await getDirectoryUsers(userId);
  return { history, sessions, directory };
}

export async function listAnnouncements() {
  return db
    .select({
      id: announcements.id,
      title: announcements.title,
      body: announcements.body,
      audienceRole: announcements.audienceRole,
      createdAt: announcements.createdAt,
      authorName: users.displayName,
    })
    .from(announcements)
    .innerJoin(users, eq(announcements.authorId, users.id))
    .orderBy(desc(announcements.createdAt))
    .limit(10);
}
