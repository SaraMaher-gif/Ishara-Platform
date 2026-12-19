// Idempotent seed script for Ishara Hub — Egyptian Sign Language Platform
import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  achievements,
  announcements,
  avatarItems,
  careerLessons,
  communityComments,
  communityPosts,
  dailySigns,
  emergencyContacts,
  emergencyMessages,
  interpreterAvailability,
  interpreterProfiles,
  jobs,
  learningLevels,
  lessons,
  libraryResources,
  parentChildLinks,
  parentTeacherMessages,
  quizQuestions,
  quizzes,
  signContributions,
  signEntries,
  supportProfessionals,
  teacherStudentAssignments,
  userAchievements,
  users,
  wallets,
  wellbeingResources,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      console.error('Seed failed:', err);
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingLevels = await db.select({ count: sql<number>`count(*)::int` }).from(learningLevels);
  if ((existingLevels[0]?.count ?? 0) > 0) {
    return; // Already seeded
  }

  // 1. Demo community accounts (representing all actors for relationships, leaderboards, directory)
  const demoUsersData = [
    {
      uid: 'seed-learner-omar',
      email: 'omar.hassan@isharahub.demo',
      displayName: 'Omar Hassan',
      role: 'learner',
      roleApprovalStatus: 'approved',
      preferredLanguage: 'en',
      bio: 'University student in Cairo learning Egyptian Sign Language and preparing for a UX career.',
      specialization: 'Visual Communication',
    },
    {
      uid: 'seed-learner-salma',
      email: 'salma.nabil@isharahub.demo',
      displayName: 'Salma Nabil',
      role: 'learner',
      roleApprovalStatus: 'approved',
      preferredLanguage: 'en',
      bio: 'Curious young learner practicing ESL alphabet and daily conversations with my parents.',
      specialization: 'Primary Education',
    },
    {
      uid: 'seed-parent-nadia',
      email: 'nadia.mansour@isharahub.demo',
      displayName: 'Nadia Mansour',
      role: 'parent',
      roleApprovalStatus: 'approved',
      preferredLanguage: 'en',
      bio: 'Parent supporting my children through bilingual Arabic & Egyptian Sign Language learning.',
      specialization: 'Family Support',
    },
    {
      uid: 'seed-teacher-karim',
      email: 'karim.farouk@isharahub.demo',
      displayName: 'Karim Farouk',
      role: 'teacher',
      roleApprovalStatus: 'approved',
      preferredLanguage: 'en',
      bio: 'Certified Egyptian Sign Language educator with 11 years teaching inclusive classrooms.',
      specialization: 'ESL Curriculum & Deaf Pedagogy',
    },
    {
      uid: 'seed-interpreter-mona',
      email: 'mona.adel@isharahub.demo',
      displayName: 'Mona Adel',
      role: 'interpreter',
      roleApprovalStatus: 'approved',
      preferredLanguage: 'en',
      bio: 'Conference, medical, and academic ESL interpreter based in Giza.',
      specialization: 'Medical & Higher Education',
    },
    {
      uid: 'seed-psych-dr-tamer',
      email: 'tamer.youssef@isharahub.demo',
      displayName: 'Dr. Tamer Youssef',
      role: 'psychologist',
      roleApprovalStatus: 'approved',
      preferredLanguage: 'en',
      bio: 'Educational psychologist focusing on confidence, peer inclusion, and family resilience.',
      specialization: 'Youth Inclusion & Mental Health',
    },
  ];

  const insertedUsers: Record<string, typeof users.$inferSelect> = {};
  for (const u of demoUsersData) {
    const [row] = await db
      .insert(users)
      .values(u)
      .onConflictDoUpdate({
        target: users.uid,
        set: { displayName: u.displayName },
      })
      .returning();
    insertedUsers[u.uid] = row;
  }

  const omar = insertedUsers['seed-learner-omar'];
  const salma = insertedUsers['seed-learner-salma'];
  const nadia = insertedUsers['seed-parent-nadia'];
  const karim = insertedUsers['seed-teacher-karim'];
  const mona = insertedUsers['seed-interpreter-mona'];
  const tamer = insertedUsers['seed-psych-dr-tamer'];

  // Wallets for demo leaderboard
  const walletSeeds = [
    { userId: omar.id, balance: 340, totalEarned: 580, currentStreak: 12, longestStreak: 18 },
    { userId: salma.id, balance: 290, totalEarned: 440, currentStreak: 9, longestStreak: 14 },
    { userId: karim.id, balance: 510, totalEarned: 820, currentStreak: 21, longestStreak: 25 },
    { userId: mona.id, balance: 220, totalEarned: 390, currentStreak: 6, longestStreak: 11 },
    { userId: nadia.id, balance: 180, totalEarned: 260, currentStreak: 5, longestStreak: 8 },
    { userId: tamer.id, balance: 150, totalEarned: 210, currentStreak: 4, longestStreak: 7 },
  ];
  const today = new Date().toISOString().slice(0, 10);
  for (const w of walletSeeds) {
    await db
      .insert(wallets)
      .values({ ...w, lastActivityDate: today })
      .onConflictDoNothing();
  }

  // Parent-child and teacher-student links
  await db
    .insert(parentChildLinks)
    .values([
      { parentId: nadia.id, childId: omar.id, relationship: 'Mother' },
      { parentId: nadia.id, childId: salma.id, relationship: 'Mother' },
    ])
    .onConflictDoNothing();

  await db
    .insert(teacherStudentAssignments)
    .values([
      { teacherId: karim.id, studentId: omar.id, cohortName: 'Cairo ESL Foundations A' },
      { teacherId: karim.id, studentId: salma.id, cohortName: 'Youth Inclusive Readers' },
    ])
    .onConflictDoNothing();

  // 2. Learning Levels (FR1)
  const levelRows = await db
    .insert(learningLevels)
    .values([
      {
        slug: 'beginner',
        title: 'Beginner',
        titleAr: 'المستوى المبتدئ',
        description: 'Build strong Egyptian Sign Language fundamentals: greetings, fingerspelling alphabet, numbers, and polite everyday exchanges.',
        sortOrder: 1,
        passThreshold: 70,
        isInitialUnlocked: true,
      },
      {
        slug: 'intermediate',
        title: 'Intermediate',
        titleAr: 'المستوى المتوسط',
        description: 'Expand into core vocabulary, ESL sentence grammar, school & family conversations, and asking clear questions.',
        sortOrder: 2,
        passThreshold: 75,
        isInitialUnlocked: false,
      },
      {
        slug: 'advanced',
        title: 'Advanced',
        titleAr: 'المستوى المتقدم',
        description: 'Master fluent situational communication, healthcare and civic dialogues, storytelling, and workplace readiness.',
        sortOrder: 3,
        passThreshold: 80,
        isInitialUnlocked: false,
      },
    ])
    .returning();

  const beginner = levelRows.find((l) => l.slug === 'beginner')!;
  const intermediate = levelRows.find((l) => l.slug === 'intermediate')!;
  const advanced = levelRows.find((l) => l.slug === 'advanced')!;

  // 3. Lessons (FR1)
  const lessonRows = await db
    .insert(lessons)
    .values([
      {
        levelId: beginner.id,
        slug: 'esl-alphabet-basics',
        title: 'Arabic & ESL Fingerspelling Alphabet',
        titleAr: 'أبجدية لغة الإشارة المصرية',
        category: 'Alphabet',
        summary: 'Learn crisp handshapes for foundational letters used to spell names, places, and unfamiliar words.',
        explanation:
          'Keep your dominant hand at shoulder height with steady lighting and relaxed shoulders. Pause briefly between repeated letters so your partner reads every handshape clearly.',
        explanationAr: 'حافظ على وضع يدك المهيمنة عند مستوى الكتف مع إضاءة واضحة واسترخاء الكتفين. توقف لحظة قصيرة بين الحروف المتكررة.',
        durationMinutes: 9,
        coinReward: 30,
        sortOrder: 1,
        mediaUrl: '/src/assets/images/lesson_esl_basics_1797713910196.jpg',
        signSteps: [
          { step: 1, cue: 'Alif (ا) — Closed fist, thumb raised gently upward on side.', cueAr: 'حرف الألف: قبضة مغلقة مع رفع الإبهام.', gestureKey: 'alif' },
          { step: 2, cue: 'Ba (ب) — Open flat palm with four fingers joined together, thumb extended.', cueAr: 'حرف الباء: كف مفتوحة مع ضم الأصابع الأربعة.', gestureKey: 'ba' },
          { step: 3, cue: 'Ta (ت) — Index and middle finger angled upward like two points.', cueAr: 'حرف التاء: رفع السبابة والوسطى قليلاً.', gestureKey: 'ta' },
          { step: 4, cue: 'Mim (م) — Curved fingers lightly touching thumb tip.', cueAr: 'حرف الميم: ثني الأصابع برفق نحو الإبهام.', gestureKey: 'mim' },
        ],
      },
      {
        levelId: beginner.id,
        slug: 'esl-numbers-1-10',
        title: 'Everyday Numbers 1 to 10',
        titleAr: 'الأرقام اليومية من ١ إلى ١٠',
        category: 'Numbers',
        summary: 'Count confidently when sharing phone numbers, prices, bus lines, and classroom groups.',
        explanation:
          'In Egyptian Sign Language, clear finger separation matters more than speed. Maintain eye contact and angle your palm outward for counting items.',
        explanationAr: 'في لغة الإشارة المصرية، وضوح فصل الأصابع أهم من السرعة. حافظ على التواصل البصري أثناء العد.',
        durationMinutes: 7,
        coinReward: 25,
        sortOrder: 2,
        mediaUrl: '/src/assets/images/hero_inclusive_learning_1797713909065.jpg',
        signSteps: [
          { step: 1, cue: 'One (١) — Raise index finger vertically facing forward.', cueAr: 'واحد: رفع السبابة للأعلى.', gestureKey: 'num1' },
          { step: 2, cue: 'Two (٢) — Raise index and middle finger in a clear V shape.', cueAr: 'اثنان: رفع السبابة والوسطى.', gestureKey: 'num2' },
          { step: 3, cue: 'Five (٥) — All five fingers spread gently in an open palm.', cueAr: 'خمسة: فتح جميع الأصابع الخمسة.', gestureKey: 'wave' },
          { step: 4, cue: 'Ten (١٠) — Thumbs-up shaken gently side to side.', cueAr: 'عشرة: رفع الإبهام مع تحريكه برفق.', gestureKey: 'ok' },
        ],
      },
      {
        levelId: beginner.id,
        slug: 'daily-greetings-courtesy',
        title: 'Greetings & Polite Expressions',
        titleAr: 'التحيات وعبارات المجاملة',
        category: 'Daily Conversations',
        summary: 'Greet family, classmates, and colleagues naturally with Salam, Thank You, Please, and Welcome.',
        explanation:
          'Facial expression carries tone in sign language. A warm smile softens greetings, while raised eyebrows turn simple statements into friendly questions.',
        explanationAr: 'تعبيرات الوجه تحمل نبرة الحديث في لغة الإشارة. الابتسامة الدافئة تجعل التحية أكثر وداً.',
        durationMinutes: 8,
        coinReward: 30,
        sortOrder: 3,
        mediaUrl: '/src/assets/images/family_guidance_scene_1797713910133.jpg',
        signSteps: [
          { step: 1, cue: 'Salam / Hello — Open palm near forehead moving gently outward.', cueAr: 'السلام / أهلاً: حركة الكف المفتوحة من الجبهة للخارج.', gestureKey: 'wave' },
          { step: 2, cue: 'Thank You (شكراً) — Touch fingertips to chin and extend forward gracefully.', cueAr: 'شكراً: لمس أطراف الأصابع للذقن ثم توجيهها للأمام.', gestureKey: 'thanks' },
          { step: 3, cue: 'Please (من فضلك) — Flat palm placed on chest moving in a gentle circle.', cueAr: 'من فضلك: حركة دائرية بالكف المسطحة على الصدر.', gestureKey: 'heart' },
          { step: 4, cue: 'Help (مساعدة) — Closed fist resting on open opposite palm, lifted together.', cueAr: 'مساعدة: قبضة فوق كف مفتوحة ورفعهما معاً.', gestureKey: 'help' },
        ],
      },
      {
        levelId: intermediate.id,
        slug: 'esl-sentence-grammar',
        title: 'Topic-Comment Grammar & Questions',
        titleAr: 'قواعد الجملة وتكوين الأسئلة',
        category: 'Grammar',
        summary: 'Structure natural ESL sentences by placing time and topic first, followed by action and facial question markers.',
        explanation:
          'ESL commonly opens with time context (Today, Tomorrow, Yesterday) before stating the topic and comment. Use furrowed brows for WH-questions (Who, Where, When).',
        explanationAr: 'تبدأ الجملة في لغة الإشارة غالباً بالزمن ثم الموضوع والخبر. استخدم حركة الحاجبين للتفريق بين أنواع الأسئلة.',
        durationMinutes: 12,
        coinReward: 40,
        sortOrder: 1,
        mediaUrl: '/src/assets/images/lesson_esl_basics_1797713910196.jpg',
        signSteps: [
          { step: 1, cue: 'Time Marker — Sign "Tomorrow" or "Today" before your verb.', cueAr: 'تحديد الزمن قبل الفعل.', gestureKey: 'point' },
          { step: 2, cue: 'Topic First — Establish "School" or "Home" clearly in signing space.', cueAr: 'تقديم الموضوع في مساحة الإشارة.', gestureKey: 'book' },
          { step: 3, cue: 'Question Marker — Furrow brows slightly when asking "Where?" or "Why?"', cueAr: 'استخدام تعبير الوجه عند طرح السؤال.', gestureKey: 'question' },
        ],
      },
      {
        levelId: intermediate.id,
        slug: 'family-school-vocabulary',
        title: 'Family, School & Daily Routines',
        titleAr: 'الأسرة والمدرسة والروتين اليومي',
        category: 'Vocabulary',
        summary: 'Discuss homework, family members, class schedules, and teacher feedback with confidence.',
        explanation:
          'Consistent spatial indexing lets you refer to family members or classmates easily across a longer conversation without repeating every sign.',
        explanationAr: 'الاستخدام المتسق للمساحة أمامك يساعدك على الإشارة لأفراد الأسرة أو الزملاء بسهولة.',
        durationMinutes: 11,
        coinReward: 35,
        sortOrder: 2,
        mediaUrl: '/src/assets/images/family_guidance_scene_1797713910133.jpg',
        signSteps: [
          { step: 1, cue: 'Family — Form circle movement bringing both hands together cleanly.', cueAr: 'الأسرة: حركة دائرية تجمع اليدين معاً.', gestureKey: 'family' },
          { step: 2, cue: 'Book / Study — Open both flat palms outward as if opening pages.', cueAr: 'كتاب / دراسة: فتح الكفين معاً كصفحات كتاب.', gestureKey: 'book' },
          { step: 3, cue: 'School — Two gentle horizontal palm taps indicating learning together.', cueAr: 'مدرسة: تصفيق خفيف متزن باليدين.', gestureKey: 'ok' },
        ],
      },
      {
        levelId: advanced.id,
        slug: 'healthcare-civic-dialogues',
        title: 'Healthcare, Banking & Civic Situations',
        titleAr: 'الحوارات الطبية والخدمية والمواقف اليومية',
        category: 'Situational Communication',
        summary: 'Communicate clearly during clinic visits, public service appointments, and requesting an interpreter.',
        explanation:
          'When discussing urgent or technical terms, pair core signs with clear fingerspelling and confirm written notes whenever accuracy is vital.',
        explanationAr: 'في المواقف الطبية أو الرسمية، ادمج الإشارات الأساسية مع التهجئة وتأكد من التدوين الكتابي عند الحاجة.',
        durationMinutes: 14,
        coinReward: 50,
        sortOrder: 1,
        mediaUrl: '/src/assets/images/career_workshop_scene_1797713909139.jpg',
        signSteps: [
          { step: 1, cue: 'Doctor / Clinic — Lightly tap inner wrist indicating pulse check.', cueAr: 'طبيب: لمس المعصم برفق كفحص النبض.', gestureKey: 'medical' },
          { step: 2, cue: 'Emergency Help — Urgent raised open-to-fist movement requesting immediate attention.', cueAr: 'مساعدة طارئة: إشارة واضحة لطلب العون فوراً.', gestureKey: 'help' },
          { step: 3, cue: 'Interpreter — Alternate fingertips upward indicating translating between languages.', cueAr: 'مترجم: حركة تبادلية بين اليدين تدل على الترجمة.', gestureKey: 'translate' },
        ],
      },
      {
        levelId: advanced.id,
        slug: 'workplace-interviews-esl',
        title: 'Workplace Meetings & Interviews',
        titleAr: 'اجتماعات العمل والمقابلات الوظيفية',
        category: 'Situational Communication',
        summary: 'Present your skills, request accessible captions, and lead collaborative discussions professionally.',
        explanation:
          'Confident posture, clear pacing, and proactive accommodation requests set inclusive teams up for strong collaboration from day one.',
        explanationAr: 'الوقفة الواثقة والتواصل الواضح وتحديد احتياجات الإتاحة تعزز التعاون في بيئة العمل.',
        durationMinutes: 13,
        coinReward: 50,
        sortOrder: 2,
        mediaUrl: '/src/assets/images/career_workshop_scene_1797713909139.jpg',
        signSteps: [
          { step: 1, cue: 'Work / Job — Gentle tapping of dominant wrist over non-dominant wrist.', cueAr: 'عمل / وظيفة: حركة ثابتة بين المعصمين.', gestureKey: 'work' },
          { step: 2, cue: 'Team — Link hands in a forward arc indicating collaboration.', cueAr: 'فريق: إشارة تجمع اليدين للدلالة على العمل الجماعي.', gestureKey: 'family' },
          { step: 3, cue: 'Thank You / Respect — Clear deliberate closing gratitude sign.', cueAr: 'شكراً وتقديراً: ختام واضح ومهني للحوار.', gestureKey: 'thanks' },
        ],
      },
    ])
    .returning();

  // 4. Sign Language Dictionary (FR2)
  const signRows = await db
    .insert(signEntries)
    .values([
      {
        term: 'Salam (Hello)',
        termAr: 'سلام / أهلاً',
        category: 'Greetings',
        description: 'Standard warm greeting in Egyptian Sign Language used with friends, teachers, and strangers.',
        descriptionAr: 'التحية الأساسية الدافئة في لغة الإشارة المصرية.',
        handshapeGuide: 'Open flat palm near forehead moving smoothly forward with a smile.',
        gestureKey: 'wave',
        difficulty: 'Beginner',
        mediaUrl: '/src/assets/images/lesson_esl_basics_1797713910196.jpg',
      },
      {
        term: 'Thank You',
        termAr: 'شكراً',
        category: 'Greetings',
        description: 'Express sincere gratitude after receiving help, information, or hospitality.',
        descriptionAr: 'للتعبير عن الامتنان والتقدير.',
        handshapeGuide: 'Touch fingertips lightly to your chin and extend palm outward toward the listener.',
        gestureKey: 'thanks',
        difficulty: 'Beginner',
      },
      {
        term: 'Please',
        termAr: 'من فضلك',
        category: 'Greetings',
        description: 'Polite marker placed before or after a request.',
        descriptionAr: 'أسلوب مهذب يوضع قبل أو بعد الطلب.',
        handshapeGuide: 'Place flat open hand over center of chest and move gently in a small circle.',
        gestureKey: 'heart',
        difficulty: 'Beginner',
      },
      {
        term: 'Help',
        termAr: 'مساعدة',
        category: 'Emergency',
        description: 'Essential sign for asking for assistance or offering support.',
        descriptionAr: 'إشارة أساسية لطلب أو تقديم المساعدة.',
        handshapeGuide: 'Rest dominant closed fist (thumb up) on flat non-dominant palm and lift both upward.',
        gestureKey: 'help',
        difficulty: 'Beginner',
      },
      {
        term: 'Family',
        termAr: 'أسرة',
        category: 'Family',
        description: 'Refers to parents, siblings, and close household members.',
        descriptionAr: 'تشير إلى الوالدين والإخوة وأفراد الأسرة.',
        handshapeGuide: 'Bring both curved hands together from center outward into a closing circle.',
        gestureKey: 'family',
        difficulty: 'Beginner',
        mediaUrl: '/src/assets/images/family_guidance_scene_1797713910133.jpg',
      },
      {
        term: 'Book',
        termAr: 'كتاب',
        category: 'Education',
        description: 'Used across classroom lessons, reading sessions, and the digital library.',
        descriptionAr: 'تستخدم في الدروس والمكتبة الرقمية.',
        handshapeGuide: 'Press palms together, then open upward like unfolding two pages.',
        gestureKey: 'book',
        difficulty: 'Beginner',
      },
      {
        term: 'Doctor',
        termAr: 'طبيب',
        category: 'Emergency',
        description: 'Important sign for clinics, pharmacies, and medical emergencies.',
        descriptionAr: 'إشارة مهمة للعيادات وحالات الطوارئ الطبية.',
        handshapeGuide: 'Tap two fingertips gently twice against the inside of the opposite wrist.',
        gestureKey: 'medical',
        difficulty: 'Intermediate',
      },
      {
        term: 'Interpreter',
        termAr: 'مترجم إشارة',
        category: 'Communication',
        description: 'Used to request or introduce a qualified sign language interpreter.',
        descriptionAr: 'لطلب أو التعريف بمترجم لغة إشارة مؤهل.',
        handshapeGuide: 'Bring both curved index/thumb hands together and rotate alternating sides smoothly.',
        gestureKey: 'translate',
        difficulty: 'Intermediate',
      },
      {
        term: 'Work / Job',
        termAr: 'عمل / وظيفة',
        category: 'Career',
        description: 'Discussing employment, tasks, internships, or career paths.',
        descriptionAr: 'للحديث عن الوظائف والمهام والمسار المهني.',
        handshapeGuide: 'Gently tap dominant wrist onto the back of the opposite wrist twice.',
        gestureKey: 'work',
        difficulty: 'Intermediate',
        mediaUrl: '/src/assets/images/career_workshop_scene_1797713909139.jpg',
      },
      {
        term: 'Question / Why',
        termAr: 'سؤال / لماذا',
        category: 'Grammar',
        description: 'Marker for asking clear questions or inviting explanation.',
        descriptionAr: 'لطرح سؤال أو طلب توضيح.',
        handshapeGuide: 'Trace a subtle downward curve with index finger while furrowing eyebrows slightly.',
        gestureKey: 'question',
        difficulty: 'Intermediate',
      },
      {
        term: 'Alif (A)',
        termAr: 'حرف الألف',
        category: 'Alphabet',
        description: 'First letter of the Arabic fingerspelling alphabet.',
        descriptionAr: 'الحرف الأول في أبجدية الإشارة العربية.',
        handshapeGuide: 'Closed fist with thumb extended straight upward beside fingers.',
        gestureKey: 'alif',
        difficulty: 'Beginner',
      },
      {
        term: 'Number One',
        termAr: 'رقم واحد',
        category: 'Numbers',
        description: 'Represents quantity one or first item in sequence.',
        descriptionAr: 'يمثل الرقم واحد أو الترتيب الأول.',
        handshapeGuide: 'Raise dominant index finger straight up, palm facing forward.',
        gestureKey: 'num1',
        difficulty: 'Beginner',
      },
      {
        term: 'Good / Okay',
        termAr: 'جيد / تمام',
        category: 'Daily',
        description: 'Affirming understanding, agreement, or well-being.',
        descriptionAr: 'لتأكيد الفهم أو الموافقة أو الاطمئنان.',
        handshapeGuide: 'Steady thumbs-up gesture accompanied by a clear positive nod.',
        gestureKey: 'ok',
        difficulty: 'Beginner',
      },
      {
        term: 'Focus / Look',
        termAr: 'انظر / ركز',
        category: 'Education',
        description: 'Directing visual attention to the board, screen, or captions.',
        descriptionAr: 'لتوجيه الانتباه البصري نحو الشاشة أو السبورة.',
        handshapeGuide: 'Point index finger calmly toward the object or screen.',
        gestureKey: 'point',
        difficulty: 'Beginner',
      },
    ])
    .returning();

  // Daily Sign & 3-day history (FR3)
  const dateOffset = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d.toISOString().slice(0, 10);
  };
  await db
    .insert(dailySigns)
    .values([
      {
        signId: signRows[0].id,
        featuredDate: dateOffset(0),
        tip: 'Practice Salam in front of a mirror with relaxed shoulders and a welcoming smile.',
        tipAr: 'تدرب على إشارة السلام أمام المرآة باسترخاء وابتسامة دافئة.',
      },
      {
        signId: signRows[1].id,
        featuredDate: dateOffset(1),
        tip: 'Use Thank You smoothly after every live caption session or interpreter booking.',
        tipAr: 'استخدم إشارة شكراً بسلاسة بعد كل جلسة ترجمة أو دعم.',
      },
      {
        signId: signRows[3].id,
        featuredDate: dateOffset(2),
        tip: 'Teach every household member the Help sign so everyone can act quickly.',
        tipAr: 'علّم جميع أفراد الأسرة إشارة المساعدة لتسهيل التواصل الفوري.',
      },
    ])
    .onConflictDoNothing();

  // 5. Quizzes & Questions (FR5)
  const begLesson = lessonRows.find((l) => l.slug === 'esl-alphabet-basics')!;
  const quizRows = await db
    .insert(quizzes)
    .values([
      {
        levelId: beginner.id,
        lessonId: begLesson.id,
        title: 'Alphabet & Greetings Check',
        titleAr: 'اختبار الأبجدية والتحيات',
        kind: 'lesson',
        passPercentage: 70,
        coinReward: 40,
      },
      {
        levelId: beginner.id,
        title: 'Beginner Final Assessment',
        titleAr: 'التقييم النهائي للمستوى المبتدئ',
        kind: 'final',
        passPercentage: 70,
        coinReward: 80,
      },
      {
        levelId: intermediate.id,
        title: 'Intermediate Final Assessment',
        titleAr: 'التقييم النهائي للمستوى المتوسط',
        kind: 'final',
        passPercentage: 75,
        coinReward: 100,
      },
    ])
    .returning();

  await db.insert(quizQuestions).values([
    {
      quizId: quizRows[0].id,
      prompt: 'Which handshape represents the letter Alif (ا) in Egyptian Sign Language?',
      promptAr: 'أي شكل يد يمثل حرف الألف في لغة الإشارة المصرية؟',
      type: 'mcq',
      gestureKey: 'alif',
      options: ['Closed fist with thumb raised', 'All five fingers spread wide', 'Two fingers tapped on wrist', 'Open hand circling chest'],
      correctOptionIndex: 0,
      topicTag: 'Alphabet',
      sortOrder: 1,
    },
    {
      quizId: quizRows[0].id,
      prompt: 'Match the shown greeting gesture to its meaning.',
      promptAr: 'طابق الإشارة المعروضة بالمعنى الصحيح.',
      type: 'sign_match',
      gestureKey: 'thanks',
      options: ['Thank You', 'Doctor', 'Book', 'Question'],
      correctOptionIndex: 0,
      topicTag: 'Greetings',
      sortOrder: 2,
    },
    {
      quizId: quizRows[0].id,
      prompt: 'Why is eye contact important while signing?',
      promptAr: 'لماذا يعد التواصل البصري مهماً أثناء لغة الإشارة؟',
      type: 'mcq',
      gestureKey: 'wave',
      options: ['It conveys respect, turn-taking, and grammar cues', 'It replaces hand movement entirely', 'It is only for numbers', 'It makes signs faster'],
      correctOptionIndex: 0,
      topicTag: 'Etiquette',
      sortOrder: 3,
    },
    {
      quizId: quizRows[1].id,
      prompt: 'Match the shown sign to the correct daily need.',
      promptAr: 'طابق الإشارة المعروضة بالاحتياج اليومي الصحيح.',
      type: 'sign_match',
      gestureKey: 'help',
      options: ['School', 'Help', 'Number One', 'Job'],
      correctOptionIndex: 1,
      topicTag: 'Emergency',
      sortOrder: 1,
    },
    {
      quizId: quizRows[1].id,
      prompt: 'Where should your dominant hand stay during fingerspelling?',
      promptAr: 'أين يجب أن تكون اليد المهيمنة أثناء التهجئة؟',
      type: 'mcq',
      gestureKey: 'alif',
      options: ['Behind your back', 'Near shoulder height with steady lighting', 'Under the table', 'Above your head'],
      correctOptionIndex: 1,
      topicTag: 'Alphabet',
      sortOrder: 2,
    },
    {
      quizId: quizRows[1].id,
      prompt: 'Identify this polite sign shown on screen.',
      promptAr: 'حدد هذه الإشارة المهذبة المعروضة.',
      type: 'sign_match',
      gestureKey: 'heart',
      options: ['Please', 'Doctor', 'Alif', 'One'],
      correctOptionIndex: 0,
      topicTag: 'Greetings',
      sortOrder: 3,
    },
    {
      quizId: quizRows[1].id,
      prompt: 'How do you sign Number One clearly?',
      promptAr: 'كيف تؤدي إشارة الرقم واحد بوضوح؟',
      type: 'mcq',
      gestureKey: 'num1',
      options: ['Raise index finger straight up facing forward', 'Circle palm on chest', 'Tap wrists together', 'Point down'],
      correctOptionIndex: 0,
      topicTag: 'Numbers',
      sortOrder: 4,
    },
    {
      quizId: quizRows[2].id,
      prompt: 'In ESL grammar, what usually comes at the start of a sentence?',
      promptAr: 'في قواعد لغة الإشارة المصرية، ما الذي يأتي غالباً في بداية الجملة؟',
      type: 'mcq',
      gestureKey: 'point',
      options: ['Time context (Today, Tomorrow)', 'Only adjectives', 'Punctuation marks', 'Closing farewell'],
      correctOptionIndex: 0,
      topicTag: 'Grammar',
      sortOrder: 1,
    },
    {
      quizId: quizRows[2].id,
      prompt: 'Match the sign representing a medical professional.',
      promptAr: 'طابق الإشارة التي تمثل الطبيب.',
      type: 'sign_match',
      gestureKey: 'medical',
      options: ['Book', 'Doctor', 'Family', 'Hello'],
      correctOptionIndex: 1,
      topicTag: 'Vocabulary',
      sortOrder: 2,
    },
  ]);

  // 6. Achievements & Avatar Items (FR7, FR8)
  const achRows = await db
    .insert(achievements)
    .values([
      { code: 'first_lesson', title: 'First Step', titleAr: 'الخطوة الأولى', description: 'Complete your first ESL lesson.', requirementLabel: '1 lesson completed', coinBonus: 25 },
      { code: 'streak_7', title: 'Dedicated Week', titleAr: 'أسبوع من الالتزام', description: 'Practice Egyptian Sign Language 7 days in a row.', requirementLabel: '7-day streak', coinBonus: 50 },
      { code: 'quiz_master', title: 'Assessment Scholar', titleAr: 'باحث متميز', description: 'Pass any level final assessment with 70% or higher.', requirementLabel: 'Pass 1 final assessment', coinBonus: 60 },
      { code: 'dictionary_favs', title: 'Word Collector', titleAr: 'جامع الإشارات', description: 'Save 3 signs to your personal dictionary favorites.', requirementLabel: '3 favorite signs', coinBonus: 30 },
      { code: 'community_helper', title: 'Sign Contributor', titleAr: 'مساهم في القاموس', description: 'Submit a new sign entry for community review.', requirementLabel: '1 sign submission', coinBonus: 40 },
    ])
    .returning();

  await db
    .insert(userAchievements)
    .values([{ userId: omar.id, achievementId: achRows[0].id }])
    .onConflictDoNothing();

  await db
    .insert(avatarItems)
    .values([
      { code: 'frame_teal_nile', name: 'Nile Teal Ring', nameAr: 'إطار النيل الفيروزي', slot: 'frame', priceCoins: 50, accentHex: '#218C83', description: 'Clean teal profile ring for active ESL learners.' },
      { code: 'frame_navy_scholar', name: 'Cairo Navy Crest', nameAr: 'إطار القاهرة الكحلي', slot: 'frame', priceCoins: 90, accentHex: '#193653', description: 'Classic navy institutional frame celebrating steady study.' },
      { code: 'frame_gold_horizon', name: 'Horizon Gold Rim', nameAr: 'إطار الأفق الذهبي', slot: 'frame', priceCoins: 140, accentHex: '#B45309', description: 'Award-tier amber frame for assessment achievers.' },
      { code: 'badge_bridge_builder', name: 'Bridge Builder Pin', nameAr: 'وسام جسر التواصل', slot: 'badge', priceCoins: 60, accentHex: '#0F766E', description: 'Highlights dedication to inclusive communication.' },
      { code: 'badge_mentor_star', name: 'Study Guide Pin', nameAr: 'وسام المرشد', slot: 'badge', priceCoins: 110, accentHex: '#1D4ED8', description: 'Earned by supporting fellow learners.' },
      { code: 'bg_oasis_light', name: 'Soft Oasis Backdrop', nameAr: 'خلفية الواحة الهادئة', slot: 'background', priceCoins: 70, accentHex: '#E8F1F7', description: 'Calm light-blue background behind your avatar.' },
    ])
    .onConflictDoNothing();

  // 7. Library Resources (FR17)
  await db.insert(libraryResources).values([
    {
      title: 'The Quiet Garden Story',
      titleAr: 'قصة الحديقة الهادئة',
      resourceType: 'Story',
      ageGroup: 'Children',
      subject: 'Inclusion & Empathy',
      summary: 'An illustrated children’s story about two neighbors in Alexandria who discover friendship through sign language.',
      accessibilityTags: ['ESL Gloss', 'Arabic & English Text', 'High-Contrast Layout'],
      contentBody:
        'Chapter 1: Layla loved watering jasmine plants every morning. When her new neighbor Karim moved in, she waved Salam with a warm smile. Karim signed Thank You and showed her the sign for Flower. Together they drew labels showing Arabic words, English words, and simple handshape cues so every child on the street could share the garden.',
      mediaUrl: '/src/assets/images/digital_library_banner_1797713910205.jpg',
      sizeKb: 145,
    },
    {
      title: 'Illustrated ESL Starter Handbook',
      titleAr: 'دليل البداية المصور للغة الإشارة المصرية',
      resourceType: 'Book',
      ageGroup: 'All Ages',
      subject: 'Egyptian Sign Language',
      summary: 'Printable reference covering core alphabet, numbers, family words, and everyday polite expressions.',
      accessibilityTags: ['Captioned Video Cues', 'Offline Ready', 'Large Print'],
      contentBody:
        'Unit 1: Lighting & Signing Space — Stand or sit facing good natural light so handshapes and facial grammar remain crisp. Unit 2: Greetings — Always combine open-palm greetings with warm eye contact. Unit 3: Asking Questions — Raise eyebrows for yes/no questions; gently furrow brows for who/what/where.',
      mediaUrl: '/src/assets/images/lesson_esl_basics_1797713910196.jpg',
      sizeKb: 280,
    },
    {
      title: 'Classroom Inclusion Tips for Teachers',
      titleAr: 'إرشادات الدمج الصفي للمعلمين',
      resourceType: 'Guide',
      ageGroup: 'Adults',
      subject: 'Pedagogy',
      summary: 'Practical seating, visual cue, and live caption setup strategies for Egyptian schools and universities.',
      accessibilityTags: ['Transcript Included', 'Downloadable PDF Text'],
      contentBody:
        '1. Arrange seating in a gentle semicircle so deaf and hard-of-hearing learners can see both the instructor and peers. 2. Share key vocabulary slides 24 hours before class. 3. Use Ishara Hub Live Lecture Captions during spoken explanations so transcripts remain searchable afterward.',
      mediaUrl: '/src/assets/images/hero_inclusive_learning_1797713909065.jpg',
      sizeKb: 190,
    },
    {
      title: 'Sunny & The Signing Cat (Episode 1)',
      titleAr: 'سامي والقط المتحدث بالإشارة (الحلقة ١)',
      resourceType: 'Cartoon',
      ageGroup: 'Children',
      subject: 'Daily Vocabulary',
      summary: 'Playful visual story teaching children colors, counting 1–10, and sharing feelings.',
      accessibilityTags: ['Full Subtitles', 'Sign-Language Overlay Ready', 'Offline Pack'],
      contentBody:
        'Scene 1: Sunny wakes up and signs Good Morning to his sister. Scene 2: They count three bowls of water together using ESL number signs. Scene 3: When Sunny feels sleepy, he signs Rest clearly with relaxed posture.',
      mediaUrl: '/src/assets/images/family_guidance_scene_1797713910133.jpg',
      sizeKb: 310,
    },
    {
      title: 'Navigating Cairo Public Transit Visually',
      titleAr: 'دليل التنقل البصري في القاهرة',
      resourceType: 'Video',
      ageGroup: 'Teens',
      subject: 'Independent Living',
      summary: 'Real-world situational phrases for Metro stations, ticket counters, and asking directions.',
      accessibilityTags: ['Captioned', 'Bilingual EN/AR', 'Emergency Cues'],
      contentBody:
        'Key phrases: "Where is the exit?", "I need line 2", "Please write the station name", and "Thank you for helping". Keep a quick-reply caption card open on your phone for noisy stations.',
      mediaUrl: '/src/assets/images/career_workshop_scene_1797713909139.jpg',
      sizeKb: 220,
    },
  ]);

  // 8. Emotional Well-being & Professionals (FR16)
  await db.insert(wellbeingResources).values([
    {
      category: 'Self-Confidence',
      title: 'Owning Your Communication Style',
      titleAr: 'الثقة بأسلوب تواصلك',
      summary: 'Practical affirmations and strategies for advocating for captions, clear sightlines, or an interpreter without hesitation.',
      scenarioPrompt: 'You join a new group project and teammates start speaking fast while looking at their laptops.',
      scenarioChoices: [
        { label: 'Stay silent and hope to read notes later', outcome: 'You miss key decisions and feel left out. Asking early keeps the team aligned.' },
        { label: 'Politely ask to enable captions and speak one at a time', outcome: 'Strong choice! Most peers appreciate clear structure and better meeting notes.' },
        { label: 'Message the group leader with a written summary request', outcome: 'Helpful backup step alongside live captions so nothing is missed.' },
      ],
      accessibilityInfo: 'English & Arabic text · High-contrast layout · Visual scenario guide',
      mediaUrl: '/src/assets/images/wellbeing_community_art_1797713910544.jpg',
    },
    {
      category: 'Bullying Prevention',
      title: 'Responding Safely to Exclusion or Teasing',
      titleAr: 'التعامل الآمن مع التنمر أو الاستبعاد',
      summary: 'Learn how to identify bullying, document incidents safely, reach trusted adults, and file a confidential report.',
      scenarioPrompt: 'A classmate repeatedly mimics hand gestures in a mocking way during break time.',
      scenarioChoices: [
        { label: 'Move near a trusted teacher or friend and document what happened', outcome: 'Keeping safe and recording dates helps teachers intervene effectively.' },
        { label: 'Use the confidential bullying report inside Ishara Hub', outcome: 'Your report goes directly to authorized school/admin moderators with privacy protection.' },
      ],
      accessibilityInfo: 'Confidential report link · Step-by-step visual guide',
    },
    {
      category: 'Emotional Awareness',
      title: 'Naming Stress & Taking Visual Breaks',
      titleAr: 'فهم التوتر وأخذ فترات راحة بصرية',
      summary: 'Visual concentration takes real energy. Explore simple breathing rhythms and rest routines to prevent fatigue.',
      accessibilityInfo: 'Caption-free quiet exercise · Step pacing guide',
    },
    {
      category: 'Social Inclusion',
      title: 'Building Inclusive Friendships at School & Work',
      titleAr: 'بناء صداقات دامجة في المدرسة والعمل',
      summary: 'Share simple greeting signs with friends and organize visual game nights where everyone participates equally.',
      accessibilityInfo: 'Family & peer shareable guide · Printable checklist',
    },
  ]);

  await db.insert(supportProfessionals).values([
    {
      userId: tamer.id,
      name: 'Dr. Tamer Youssef',
      title: 'Educational Psychologist',
      specialty: 'Youth confidence, school bullying recovery & family counseling',
      languages: ['Arabic', 'English', 'Basic ESL'],
      sessionMode: 'Text Chat & Captioned Video',
      availabilitySummary: 'Sun – Wed · 10:00 AM – 4:00 PM EET',
    },
    {
      name: 'Sara El-Masry',
      title: 'Deaf Community Counselor',
      specialty: 'Emotional awareness, identity pride & workplace transitions',
      languages: ['Egyptian Sign Language', 'Arabic'],
      sessionMode: 'Direct ESL Video Session',
      availabilitySummary: 'Mon – Thu · 1:00 PM – 6:00 PM EET',
    },
    {
      name: 'Dr. Hany Girgis',
      title: 'Family Support Specialist',
      specialty: 'Supporting hearing parents raising deaf children',
      languages: ['Arabic', 'English'],
      sessionMode: 'Captioned Video & In-Person (Cairo)',
      availabilitySummary: 'Tue & Thu · 9:00 AM – 3:00 PM EET',
    },
  ]);

  // 9. Emergency Predefined Messages & Demo Contacts (FR19, FR20)
  await db.insert(emergencyMessages).values([
    { code: 'med_help', category: 'Medical', label: 'Need Medical Help', labelAr: 'أحتاج مساعدة طبية', messageText: 'I am deaf/hard-of-hearing and need urgent medical help. Please communicate via written text or sign language interpreter.', signGuide: 'Tap inner wrist (Doctor) + lift closed fist on open palm (Help).' },
    { code: 'safety_now', category: 'Safety Threat', label: 'Feel Unsafe — Contact Me', labelAr: 'أشعر بعدم الأمان', messageText: 'Please check on me immediately by text message. I feel unsafe at my current location.', signGuide: 'Cross arms firmly, then point outward with urgent raised brows.' },
    { code: 'lost_assist', category: 'Lost / Assistance', label: 'Lost / Need Directions', labelAr: 'أحتاج إرشاداً للطريق', messageText: 'I need help finding my way back. Please write the directions or call my trusted contact.', signGuide: 'Index finger circle (Question) + flat directional sweep.' },
    { code: 'comm_interp', category: 'Communication Help', label: 'Need Interpreter Urgently', labelAr: 'أحتاج مترجم إشارة فوراً', messageText: 'I need urgent Egyptian Sign Language interpretation support for an important conversation.', signGuide: 'Alternate fingertips upward (Interpreter) + Help sign.' },
  ]).onConflictDoNothing();

  await db.insert(emergencyContacts).values([
    { userId: nadia.id, name: 'Hassan Mansour', relationship: 'Father', phone: '+20 100 555 0142', email: 'hassan.family@isharahub.demo', preferredLanguage: 'ar', notes: 'Primary daytime contact in Heliopolis.' },
    { userId: omar.id, name: 'Nadia Mansour', relationship: 'Mother', phone: '+20 100 555 0198', email: 'nadia.mansour@isharahub.demo', preferredLanguage: 'en', notes: 'Available via SMS and WhatsApp text.' },
  ]);

  // 10. Interpreters & Availability (FR21)
  const interpRows = await db
    .insert(interpreterProfiles)
    .values([
      {
        userId: mona.id,
        name: 'Mona Adel',
        specializations: ['Medical', 'University Lectures', 'Legal'],
        languages: ['Egyptian Sign Language', 'Arabic', 'English'],
        hourlyRateEgp: 280,
        ratingLabel: '4.9 / 5 · 120+ sessions',
        bio: 'Senior ESL interpreter specializing in hospital consultations, academic defenses, and public conferences.',
        availabilityNote: 'Available Sun–Thu for online video & Greater Cairo in-person bookings.',
        verified: true,
      },
      {
        name: 'Youssef Kamal',
        specializations: ['Job Interviews', 'Technology Meetings', 'Banking'],
        languages: ['Egyptian Sign Language', 'English', 'Arabic'],
        hourlyRateEgp: 240,
        ratingLabel: '4.8 / 5 · 85+ sessions',
        bio: 'Corporate inclusion interpreter helping deaf professionals shine in interviews and agile team workshops.',
        availabilityNote: 'Weekday mornings & early evenings (Video & Smart Village).',
        verified: true,
      },
      {
        name: 'Rania Soliman',
        specializations: ['School Meetings', 'Parent Counseling', 'Events'],
        languages: ['Egyptian Sign Language', 'Arabic'],
        hourlyRateEgp: 200,
        ratingLabel: '4.9 / 5 · 95+ sessions',
        bio: 'Warm family-focused interpreter experienced in primary school conferences and inclusive community events.',
        availabilityNote: 'Mon, Wed, Sat — Video & Alexandria/Cairo.',
        verified: true,
      },
    ])
    .returning();

  const nextDay = (plus: number) => {
    const d = new Date();
    d.setDate(d.getDate() + plus);
    return d.toISOString().slice(0, 10);
  };
  await db.insert(interpreterAvailability).values([
    { interpreterId: interpRows[0].id, slotDate: nextDay(1), startTime: '10:00', endTime: '11:00', isBooked: false },
    { interpreterId: interpRows[0].id, slotDate: nextDay(1), startTime: '14:00', endTime: '15:00', isBooked: false },
    { interpreterId: interpRows[0].id, slotDate: nextDay(2), startTime: '11:00', endTime: '12:00', isBooked: false },
    { interpreterId: interpRows[1].id, slotDate: nextDay(1), startTime: '13:00', endTime: '14:00', isBooked: false },
    { interpreterId: interpRows[1].id, slotDate: nextDay(3), startTime: '16:00', endTime: '17:00', isBooked: false },
    { interpreterId: interpRows[2].id, slotDate: nextDay(2), startTime: '09:30', endTime: '10:30', isBooked: false },
    { interpreterId: interpRows[2].id, slotDate: nextDay(4), startTime: '15:00', endTime: '16:00', isBooked: false },
  ]);

  // 11. Career Development & Jobs (FR23, FR24)
  await db.insert(careerLessons).values([
    {
      pathName: 'Workplace Readiness',
      title: 'Writing a Clear Visual CV & Cover Note',
      titleAr: 'كتابة سيرة ذاتية واضحة وخطاب تقديم',
      summary: 'Highlight projects, technical skills, and optional workplace accessibility preferences professionally.',
      workplaceScenario: 'You are applying for a remote junior designer role. Share your portfolio first and note that captioned meetings help you collaborate efficiently.',
      interviewTips: ['Lead with measurable outcomes from past projects.', 'Request written interview questions or live captions in advance.', 'Prepare a concise written introduction about your strengths.'],
      sortOrder: 1,
      coinReward: 35,
    },
    {
      pathName: 'Interview Preparation',
      title: 'Acing Interviews with Captions or an Interpreter',
      titleAr: 'التفوق في المقابلات الوظيفية باستخدام الترجمة الفورية',
      summary: 'Practice timing, visual turn-taking, and explaining your workflow strengths to hiring managers.',
      workplaceScenario: 'During a video interview, the audio briefly overlaps. Pause politely and confirm the question in the chat box.',
      interviewTips: ['Test lighting and camera framing so hands and face stay clearly visible.', 'Keep key talking points open beside your webcam.', 'Follow up with a crisp thank-you email summarizing next steps.'],
      sortOrder: 2,
      coinReward: 40,
    },
    {
      pathName: 'Professional Communication',
      title: 'Asynchronous Collaboration & Team Updates',
      titleAr: 'التواصل المهني غير المتزامن وتحديثات الفريق',
      summary: 'Master crisp written stand-ups, shared docs, and requesting meeting transcripts.',
      workplaceScenario: 'Your team runs daily 10-minute stand-ups. Post a 3-line summary before the meeting so discussions start productively.',
      interviewTips: ['Summarize decisions and owners right after calls.', 'Use clear bullet points for blockers and deadlines.', 'Invite teammates to turn on automatic captions in video meetings.'],
      sortOrder: 3,
      coinReward: 35,
    },
  ]);

  await db.insert(jobs).values([
    {
      title: 'Junior UX / Accessibility Designer',
      company: 'Nile Digital Lab',
      location: 'Cairo',
      workMode: 'Hybrid',
      skills: ['Figma', 'WCAG Accessibility', 'Wireframing', 'Visual Communication'],
      description: 'Join a collaborative product team building inclusive civic and mobile experiences across Egypt.',
      responsibilities: 'Create accessible wireframes, run usability tests, collaborate asynchronously in Figma and Slack, and document design tokens.',
      qualifications: 'Portfolio showing 2+ UI or UX projects, familiarity with color contrast and keyboard focus standards.',
      deadline: nextDay(25),
      postedByUserId: karim.id,
      isActive: true,
    },
    {
      title: 'Data Entry & Quality Coordinator',
      company: 'Alexandria Health Systems',
      location: 'Alexandria',
      workMode: 'Remote',
      skills: ['Spreadsheets', 'Attention to Detail', 'Documentation', 'Arabic / English'],
      description: 'Maintain accurate digital records with full written workflows and captioned weekly syncs.',
      responsibilities: 'Verify intake records, flag formatting inconsistencies, and compile weekly summary reports.',
      qualifications: 'Strong spreadsheet organization skills and reliable internet access.',
      deadline: nextDay(18),
      postedByUserId: karim.id,
      isActive: true,
    },
    {
      title: 'Egyptian Sign Language Content Reviewer',
      company: 'EduAccess Egypt',
      location: 'Giza',
      workMode: 'Hybrid',
      skills: ['Egyptian Sign Language', 'Video Review', 'Arabic Literacy', 'Curriculum QA'],
      description: 'Review educational ESL videos, captions, and dictionary entries to guarantee linguistic accuracy.',
      responsibilities: 'Audit handshape clarity, approve captions, and collaborate with teachers to refine beginner lessons.',
      qualifications: 'Fluent Egyptian Sign Language proficiency and strong attention to educational clarity.',
      deadline: nextDay(30),
      postedByUserId: karim.id,
      isActive: true,
    },
    {
      title: 'Frontend Web Developer (Inclusive Apps)',
      company: 'Masr Tech Hub',
      location: 'Cairo',
      workMode: 'Remote',
      skills: ['TypeScript', 'React', 'HTML/ARIA', 'CSS'],
      description: 'Build fast, keyboard-first web apps with full written specs and live-captioned sprint reviews.',
      responsibilities: 'Implement accessible UI components, write clean responsive CSS, and collaborate via GitHub pull requests.',
      qualifications: '1+ year building React or TypeScript web interfaces with semantic HTML.',
      deadline: nextDay(22),
      postedByUserId: karim.id,
      isActive: true,
    },
  ]);

  // 12. Community Posts, Comments, Messages, Announcements & Pending Sign Contribution
  const postRows = await db
    .insert(communityPosts)
    .values([
      {
        authorId: nadia.id,
        category: 'Family Tips',
        title: 'Creating a 15-Minute Evening Sign Practice Routine at Home',
        body: 'Our family picks three words from the Daily Sign card after dinner and uses them in silly stories together. Our youngest learned 40 signs in one month without feeling like homework!',
        mediaUrl: '/src/assets/images/family_guidance_scene_1797713910133.jpg',
        status: 'published',
      },
      {
        authorId: karim.id,
        category: 'School Inclusion',
        title: 'Three Quick Seating Tweaks That Transform Classroom Participation',
        body: 'Simply forming a U-shape around the teacher, keeping the projector light balanced, and turning on live lecture captions keeps every deaf and hard-of-hearing student engaged in real time.',
        mediaUrl: '/src/assets/images/hero_inclusive_learning_1797713909065.jpg',
        status: 'published',
      },
      {
        authorId: omar.id,
        category: 'Success Stories',
        title: 'How I Prepared for My First Inclusive Tech Interview',
        body: 'I completed the Career Readiness path here, requested live captions ahead of time, and shared a clear Figma portfolio. The hiring manager told me my written follow-up stood out immediately.',
        status: 'published',
      },
    ])
    .returning();

  await db.insert(communityComments).values([
    { postId: postRows[0].id, authorId: karim.id, body: 'Wonderful routine Nadia! Short daily repetition builds lasting fluency much faster than long weekend cramming.' },
    { postId: postRows[1].id, authorId: mona.id, body: 'Also remind presenters not to stand directly in front of a bright window—silhouette glare hides facial grammar.' },
  ]);

  await db.insert(parentTeacherMessages).values([
    {
      senderId: karim.id,
      recipientId: nadia.id,
      studentId: salma.id,
      body: 'Salma showed wonderful progress with Greetings and Numbers this week. Practicing Fingerspelling for 5 minutes daily will help her speed even further.',
      isFeedback: true,
      recommendation: 'Try the Fingerspelling mini-game twice this week.',
      difficultyFlag: false,
      isRead: false,
    },
    {
      senderId: nadia.id,
      recipientId: karim.id,
      studentId: salma.id,
      body: 'Thank you Mr. Karim! We will practice the Alif–Mim handshapes together tonight.',
      isFeedback: false,
      difficultyFlag: false,
      isRead: true,
    },
  ]);

  await db.insert(announcements).values([
    {
      authorId: karim.id,
      title: 'Welcome to the New Egyptian Sign Language Term',
      body: 'Beginner, Intermediate, and Advanced modules are open. Remember to save key lessons offline inside the Library tab if you study on the go.',
      audienceRole: 'all',
    },
    {
      authorId: karim.id,
      title: 'Friday Live Practice Circle (With Captions)',
      body: 'Join our inclusive community session this Friday at 4:00 PM EET using Live Lecture Captions mode.',
      audienceRole: 'learner',
    },
  ]);

  await db.insert(signContributions).values([
    {
      contributorId: omar.id,
      term: 'Metro Station',
      termAr: 'محطة المترو',
      category: 'Daily',
      description: 'Everyday transit sign used by students and commuters across Cairo and Giza.',
      handshapeGuide: 'Flat palm represents platform while curved opposite fingers glide beneath.',
      status: 'pending',
    },
  ]);

  // Verify daily sign exists without error
  await db.select().from(dailySigns).where(eq(dailySigns.featuredDate, today));
}
