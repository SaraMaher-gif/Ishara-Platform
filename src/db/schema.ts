// PostgreSQL schema via Drizzle ORM — designed with strict relational integrity
// so entities map cleanly 1-to-1 to Entity Framework Core + SQL Server later.
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// --- 1. Users, Roles & Relationships ---
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(), // Firebase Auth UID
    email: text('email').notNull(),
    displayName: text('display_name').notNull(),
    role: text('role').notNull().default('learner'),
    roleApprovalStatus: text('role_approval_status').notNull().default('approved'),
    avatarUrl: text('avatar_url'),
    preferredLanguage: text('preferred_language').notNull().default('en'),
    captionFontSize: integer('caption_font_size').notNull().default(20),
    textSizePref: text('text_size_pref').notNull().default('normal'),
    dailyNotificationsEnabled: boolean('daily_notifications_enabled').notNull().default(true),
    bio: text('bio'),
    specialization: text('specialization'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('idx_users_role').on(t.role)],
);

export const parentChildLinks = pgTable(
  'parent_child_links',
  {
    id: serial('id').primaryKey(),
    parentId: integer('parent_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    childId: integer('child_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    relationship: text('relationship').notNull().default('Guardian'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('uq_parent_child').on(t.parentId, t.childId)],
);

export const teacherStudentAssignments = pgTable(
  'teacher_student_assignments',
  {
    id: serial('id').primaryKey(),
    teacherId: integer('teacher_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    studentId: integer('student_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    cohortName: text('cohort_name').notNull().default('Cairo Foundations'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('uq_teacher_student').on(t.teacherId, t.studentId)],
);

// --- 2. Learning System (FR1) ---
export const learningLevels = pgTable('learning_levels', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  titleAr: text('title_ar').notNull(),
  description: text('description').notNull(),
  sortOrder: integer('sort_order').notNull(),
  passThreshold: integer('pass_threshold').notNull().default(70),
  isInitialUnlocked: boolean('is_initial_unlocked').notNull().default(false),
});

export const lessons = pgTable(
  'lessons',
  {
    id: serial('id').primaryKey(),
    levelId: integer('level_id')
      .references(() => learningLevels.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    titleAr: text('title_ar').notNull(),
    category: text('category').notNull(),
    summary: text('summary').notNull(),
    explanation: text('explanation').notNull(),
    explanationAr: text('explanation_ar').notNull(),
    durationMinutes: integer('duration_minutes').notNull().default(8),
    coinReward: integer('coin_reward').notNull().default(25),
    sortOrder: integer('sort_order').notNull(),
    mediaUrl: text('media_url'),
    signSteps: jsonb('sign_steps').$type<Array<{ step: number; cue: string; cueAr: string; gestureKey: string }>>().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('idx_lessons_level').on(t.levelId)],
);

export const lessonProgress = pgTable(
  'lesson_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    lessonId: integer('lesson_id')
      .references(() => lessons.id, { onDelete: 'cascade' })
      .notNull(),
    completed: boolean('completed').notNull().default(false),
    lastPositionSec: integer('last_position_sec').notNull().default(0),
    completedAt: timestamp('completed_at'),
  },
  (t) => [uniqueIndex('uq_user_lesson').on(t.userId, t.lessonId)],
);

// --- 3. Sign Language Dictionary & Daily Sign (FR2, FR3, FR22) ---
export const signEntries = pgTable(
  'sign_entries',
  {
    id: serial('id').primaryKey(),
    term: text('term').notNull(),
    termAr: text('term_ar').notNull(),
    category: text('category').notNull(),
    description: text('description').notNull(),
    descriptionAr: text('description_ar').notNull(),
    handshapeGuide: text('handshape_guide').notNull(),
    gestureKey: text('gesture_key').notNull().default('wave'),
    difficulty: text('difficulty').notNull().default('Beginner'),
    mediaUrl: text('media_url'),
    status: text('status').notNull().default('approved'),
    createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('idx_signs_term').on(t.term), index('idx_signs_category').on(t.category)],
);

export const favoriteSigns = pgTable(
  'favorite_signs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    signId: integer('sign_id')
      .references(() => signEntries.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('uq_user_fav_sign').on(t.userId, t.signId)],
);

export const dailySigns = pgTable('daily_signs', {
  id: serial('id').primaryKey(),
  signId: integer('sign_id')
    .references(() => signEntries.id, { onDelete: 'cascade' })
    .notNull(),
  featuredDate: text('featured_date').notNull().unique(), // YYYY-MM-DD
  tip: text('tip').notNull(),
  tipAr: text('tip_ar').notNull(),
});

export const signContributions = pgTable('sign_contributions', {
  id: serial('id').primaryKey(),
  contributorId: integer('contributor_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  term: text('term').notNull(),
  termAr: text('term_ar').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  handshapeGuide: text('handshape_guide').notNull(),
  mediaUrl: text('media_url'),
  status: text('status').notNull().default('pending'),
  reviewNote: text('review_note'),
  reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// --- 4. Notifications (FR3) ---
export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    isRead: boolean('is_read').notNull().default(false),
    linkTarget: text('link_target').notNull().default('home'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('idx_notifications_user').on(t.userId)],
);

// --- 5. Quizzes & Games (FR5, FR6) ---
export const quizzes = pgTable('quizzes', {
  id: serial('id').primaryKey(),
  levelId: integer('level_id')
    .references(() => learningLevels.id, { onDelete: 'cascade' })
    .notNull(),
  lessonId: integer('lesson_id').references(() => lessons.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  titleAr: text('title_ar').notNull(),
  kind: text('kind').notNull().default('lesson'), // lesson | cumulative | final
  passPercentage: integer('pass_percentage').notNull().default(70),
  coinReward: integer('coin_reward').notNull().default(40),
});

export const quizQuestions = pgTable('quiz_questions', {
  id: serial('id').primaryKey(),
  quizId: integer('quiz_id')
    .references(() => quizzes.id, { onDelete: 'cascade' })
    .notNull(),
  prompt: text('prompt').notNull(),
  promptAr: text('prompt_ar').notNull(),
  type: text('type').notNull().default('mcq'), // mcq | sign_match
  gestureKey: text('gesture_key'),
  options: jsonb('options').$type<string[]>().notNull(),
  correctOptionIndex: integer('correct_option_index').notNull(),
  topicTag: text('topic_tag').notNull().default('Vocabulary'),
  sortOrder: integer('sort_order').notNull().default(1),
});

export const quizAttempts = pgTable('quiz_attempts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  quizId: integer('quiz_id')
    .references(() => quizzes.id, { onDelete: 'cascade' })
    .notNull(),
  score: integer('score').notNull(),
  totalQuestions: integer('total_questions').notNull(),
  percentage: integer('percentage').notNull(),
  passed: boolean('passed').notNull(),
  answers: jsonb('answers').$type<Array<{ questionId: number; selectedIndex: number; isCorrect: boolean }>>().notNull(),
  weakTopics: jsonb('weak_topics').$type<string[]>().notNull(),
  completedAt: timestamp('completed_at').defaultNow().notNull(),
});

export const gameSessions = pgTable('game_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  gameType: text('game_type').notNull(),
  score: integer('score').notNull(),
  maxScore: integer('max_score').notNull(),
  coinsEarned: integer('coins_earned').notNull(),
  feedback: text('feedback'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// --- 6. Gamification & Avatar Customization (FR7, FR8) ---
export const wallets = pgTable('wallets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  balance: integer('balance').notNull().default(100),
  totalEarned: integer('total_earned').notNull().default(100),
  currentStreak: integer('current_streak').notNull().default(1),
  longestStreak: integer('longest_streak').notNull().default(1),
  lastActivityDate: text('last_activity_date'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const coinTransactions = pgTable('coin_transactions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  amount: integer('amount').notNull(),
  kind: text('kind').notNull(), // reward | purchase | bonus
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const achievements = pgTable('achievements', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  titleAr: text('title_ar').notNull(),
  description: text('description').notNull(),
  requirementLabel: text('requirement_label').notNull(),
  coinBonus: integer('coin_bonus').notNull().default(25),
});

export const userAchievements = pgTable(
  'user_achievements',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    achievementId: integer('achievement_id')
      .references(() => achievements.id, { onDelete: 'cascade' })
      .notNull(),
    earnedAt: timestamp('earned_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('uq_user_achievement').on(t.userId, t.achievementId)],
);

export const avatarItems = pgTable('avatar_items', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  nameAr: text('name_ar').notNull(),
  slot: text('slot').notNull(), // frame | badge | background | scarf
  priceCoins: integer('price_coins').notNull(),
  accentHex: text('accent_hex').notNull(),
  description: text('description').notNull(),
});

export const userAvatarItems = pgTable(
  'user_avatar_items',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    itemId: integer('item_id')
      .references(() => avatarItems.id, { onDelete: 'cascade' })
      .notNull(),
    equipped: boolean('equipped').notNull().default(false),
    purchasedAt: timestamp('purchased_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('uq_user_avatar_item').on(t.userId, t.itemId)],
);

// --- 7. Communication & Translation (FR9, FR10, FR11, FR12) ---
export const videoCallRecords = pgTable('video_call_records', {
  id: serial('id').primaryKey(),
  callerId: integer('caller_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  calleeId: integer('callee_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  roomId: text('room_id').notNull(),
  status: text('status').notNull().default('ringing'),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  endedAt: timestamp('ended_at'),
});

export const captionSessions = pgTable('caption_sessions', {
  id: serial('id').primaryKey(),
  hostUserId: integer('host_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  roomCode: text('room_code').notNull(),
  mode: text('mode').notNull().default('lecture'), // lecture | social
  language: text('language').notNull().default('en-US'),
  transcript: jsonb('transcript').$type<Array<{ speaker: string; text: string; at: string }>>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const translationHistory = pgTable('translation_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  direction: text('direction').notNull(),
  inputText: text('input_text').notNull(),
  outputText: text('output_text').notNull(),
  sourceLabel: text('source_label').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// --- 8. Family, Community, Well-being & Library (FR13–FR18) ---
export const parentTeacherMessages = pgTable('parent_teacher_messages', {
  id: serial('id').primaryKey(),
  senderId: integer('sender_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recipientId: integer('recipient_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  studentId: integer('student_id').references(() => users.id, { onDelete: 'set null' }),
  body: text('body').notNull(),
  isFeedback: boolean('is_feedback').notNull().default(false),
  recommendation: text('recommendation'),
  difficultyFlag: boolean('difficulty_flag').notNull().default(false),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  audienceRole: text('audience_role').notNull().default('all'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const communityPosts = pgTable('community_posts', {
  id: serial('id').primaryKey(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  mediaUrl: text('media_url'),
  status: text('status').notNull().default('published'), // published | hidden | flagged
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const communityComments = pgTable('community_comments', {
  id: serial('id').primaryKey(),
  postId: integer('post_id')
    .references(() => communityPosts.id, { onDelete: 'cascade' })
    .notNull(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  body: text('body').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contentReports = pgTable('content_reports', {
  id: serial('id').primaryKey(),
  reporterId: integer('reporter_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  targetType: text('target_type').notNull(),
  targetId: integer('target_id').notNull().default(0),
  reason: text('reason').notNull(),
  isConfidential: boolean('is_confidential').notNull().default(false),
  status: text('status').notNull().default('open'), // open | resolved | dismissed
  resolutionNote: text('resolution_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const wellbeingResources = pgTable('wellbeing_resources', {
  id: serial('id').primaryKey(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  titleAr: text('title_ar').notNull(),
  summary: text('summary').notNull(),
  scenarioPrompt: text('scenario_prompt'),
  scenarioChoices: jsonb('scenario_choices').$type<Array<{ label: string; outcome: string }>>(),
  accessibilityInfo: text('accessibility_info').notNull(),
  mediaUrl: text('media_url'),
});

export const supportProfessionals = pgTable('support_professionals', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  title: text('title').notNull(),
  specialty: text('specialty').notNull(),
  languages: jsonb('languages').$type<string[]>().notNull(),
  sessionMode: text('session_mode').notNull(),
  availabilitySummary: text('availability_summary').notNull(),
});

export const libraryResources = pgTable('library_resources', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  titleAr: text('title_ar').notNull(),
  resourceType: text('resource_type').notNull(), // Book | Story | Cartoon | Video | Guide
  ageGroup: text('age_group').notNull(), // Children | Teens | Adults | All Ages
  subject: text('subject').notNull(),
  summary: text('summary').notNull(),
  accessibilityTags: jsonb('accessibility_tags').$type<string[]>().notNull(),
  contentBody: text('content_body').notNull(),
  mediaUrl: text('media_url'),
  downloadable: boolean('downloadable').notNull().default(true),
  sizeKb: integer('size_kb').notNull().default(120),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const downloadRecords = pgTable(
  'download_records',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    resourceId: integer('resource_id')
      .references(() => libraryResources.id, { onDelete: 'cascade' })
      .notNull(),
    sizeKb: integer('size_kb').notNull(),
    downloadedAt: timestamp('downloaded_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('uq_user_download').on(t.userId, t.resourceId)],
);

// --- 9. Safety, Emergency & Interpreters (FR19–FR21) ---
export const emergencyContacts = pgTable('emergency_contacts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  relationship: text('relationship').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  preferredLanguage: text('preferred_language').notNull().default('en'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const emergencyMessages = pgTable('emergency_messages', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  category: text('category').notNull(),
  label: text('label').notNull(),
  labelAr: text('label_ar').notNull(),
  messageText: text('message_text').notNull(),
  signGuide: text('sign_guide').notNull(),
});

export const emergencyRequests = pgTable('emergency_requests', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull(),
  messageText: text('message_text').notNull(),
  recipientContactIds: jsonb('recipient_contact_ids').$type<number[]>().notNull(),
  recipientNames: jsonb('recipient_names').$type<string[]>().notNull(),
  locationNote: text('location_note'),
  status: text('status').notNull().default('sent'), // sent | acknowledged | resolved
  acknowledgedByUserId: integer('acknowledged_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  acknowledgedAt: timestamp('acknowledged_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const interpreterProfiles = pgTable('interpreter_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  specializations: jsonb('specializations').$type<string[]>().notNull(),
  languages: jsonb('languages').$type<string[]>().notNull(),
  hourlyRateEgp: integer('hourly_rate_egp').notNull(),
  ratingLabel: text('rating_label').notNull(),
  bio: text('bio').notNull(),
  availabilityNote: text('availability_note').notNull(),
  verified: boolean('verified').notNull().default(true),
});

export const interpreterAvailability = pgTable('interpreter_availability', {
  id: serial('id').primaryKey(),
  interpreterId: integer('interpreter_id')
    .references(() => interpreterProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  slotDate: text('slot_date').notNull(), // YYYY-MM-DD
  startTime: text('start_time').notNull(), // HH:MM
  endTime: text('end_time').notNull(), // HH:MM
  isBooked: boolean('is_booked').notNull().default(false),
});

export const interpreterBookings = pgTable(
  'interpreter_bookings',
  {
    id: serial('id').primaryKey(),
    requesterId: integer('requester_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    interpreterId: integer('interpreter_id')
      .references(() => interpreterProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    slotId: integer('slot_id').references(() => interpreterAvailability.id, { onDelete: 'set null' }),
    bookingDate: text('booking_date').notNull(),
    startTime: text('start_time').notNull(),
    endTime: text('end_time').notNull(),
    topic: text('topic').notNull(),
    mode: text('mode').notNull().default('video'),
    status: text('status').notNull().default('confirmed'),
    cancelReason: text('cancel_reason'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('idx_bookings_interpreter_date').on(t.interpreterId, t.bookingDate)],
);

// --- 10. Career Development & Jobs (FR23, FR24) ---
export const careerLessons = pgTable('career_lessons', {
  id: serial('id').primaryKey(),
  pathName: text('path_name').notNull(),
  title: text('title').notNull(),
  titleAr: text('title_ar').notNull(),
  summary: text('summary').notNull(),
  workplaceScenario: text('workplace_scenario').notNull(),
  interviewTips: jsonb('interview_tips').$type<string[]>().notNull(),
  sortOrder: integer('sort_order').notNull(),
  coinReward: integer('coin_reward').notNull().default(30),
});

export const careerProgress = pgTable(
  'career_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    careerLessonId: integer('career_lesson_id')
      .references(() => careerLessons.id, { onDelete: 'cascade' })
      .notNull(),
    completed: boolean('completed').notNull().default(false),
    completedAt: timestamp('completed_at'),
  },
  (t) => [uniqueIndex('uq_user_career_lesson').on(t.userId, t.careerLessonId)],
);

export const jobs = pgTable(
  'jobs',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    company: text('company').notNull(),
    location: text('location').notNull(),
    workMode: text('work_mode').notNull(), // Remote | Hybrid | On-site
    skills: jsonb('skills').$type<string[]>().notNull(),
    description: text('description').notNull(),
    responsibilities: text('responsibilities').notNull(),
    qualifications: text('qualifications').notNull(),
    deadline: text('deadline').notNull(),
    postedByUserId: integer('posted_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('idx_jobs_location').on(t.location)],
);

export const savedJobs = pgTable(
  'saved_jobs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    jobId: integer('job_id')
      .references(() => jobs.id, { onDelete: 'cascade' })
      .notNull(),
    savedAt: timestamp('saved_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('uq_user_saved_job').on(t.userId, t.jobId)],
);

export const jobApplications = pgTable(
  'job_applications',
  {
    id: serial('id').primaryKey(),
    jobId: integer('job_id')
      .references(() => jobs.id, { onDelete: 'cascade' })
      .notNull(),
    applicantUserId: integer('applicant_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    coverNote: text('cover_note').notNull(),
    accessibilityRequest: text('accessibility_request'),
    status: text('status').notNull().default('submitted'),
    appliedAt: timestamp('applied_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('uq_user_job_app').on(t.jobId, t.applicantUserId)],
);
