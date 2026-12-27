import dotenv from 'dotenv';

dotenv.config();

// Model ka naam .env se aata hai, taaki kabhi badalna pade to code na chhedna pade
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

/* ---------------- chhote helpers ---------------- */

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAYS = 400;
const START_MINUTES = { morning: 6 * 60, afternoon: 13 * 60, evening: 17 * 60, any: 16 * 60 };
const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const BREAK_MIN = 10; // do sessions ke beech ka gap
const CLASS_BUFFER = 10; // class se pehle aur baad ka gap

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfToday = () => {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
};
const toHHMM = (min) => {
  const m = clamp(Math.round(min), 0, 24 * 60 - 1);
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};
// "16:30" ko minutes me badalta hai (galat format ho to null)
const toMinutes = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
};

/* ---------------- class timings ---------------- */

// Profile ke classes ko din-wise [start, end] blocks me badalta hai
const buildClassBlocks = (profile) => {
  const blocks = {};
  const classes = Array.from(profile?.dailySchedule?.classes || []);
  classes.forEach((c) => {
    const start = toMinutes(c.startTime);
    const end = toMinutes(c.endTime);
    if (start === null || end === null || end <= start) return;
    Array.from(c.days || []).forEach((d) => {
      const key = String(d).toLowerCase();
      (blocks[key] ||= []).push([start, end]);
    });
  });
  return blocks;
};

// Padhai ka time: uthne ke 30 min baad se sone se 30 min pehle tak
const getStudyWindow = (profile) => {
  const wake = toMinutes(profile?.dailySchedule?.wakeUp);
  const sleep = toMinutes(profile?.dailySchedule?.sleep);
  let from = (wake ?? 7 * 60) + 30;
  let to = (sleep ?? 23 * 60) - 30;
  if (to - from < 120) {
    from = 8 * 60;
    to = 22 * 60;
  }
  return { from, to };
};

// busy intervals ko hata kar bachi hui khali jagah nikalta hai
const freeGaps = (busy, from, to) => {
  const sorted = busy
    .map(([a, b]) => [Math.max(a, from), Math.min(b, to)])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);

  const gaps = [];
  let cursor = from;
  sorted.forEach(([a, b]) => {
    if (a > cursor) gaps.push([cursor, a]);
    cursor = Math.max(cursor, b);
  });
  if (cursor < to) gaps.push([cursor, to]);
  return gaps;
};

// Hafte me kisi bhi din sabse badi khali jagah kitni hai
const largestWeeklyGap = (classBlocks, from, to) => {
  let best = 0;
  DAY_NAMES.forEach((day) => {
    const busy = (classBlocks[day] || []).map(([a, b]) => [a - CLASS_BUFFER, b + CLASS_BUFFER]);
    freeGaps(busy, from, to).forEach(([a, b]) => {
      best = Math.max(best, b - a);
    });
  });
  return best;
};

// Din me ek session ke liye jagah dhundta hai. Preferred time ke baad wali jagah pehle dekhta hai.
const placeInDay = (busy, duration, from, to, preferred) => {
  const pieces = [];
  freeGaps(busy, from, to).forEach(([a, b]) => {
    if (b <= preferred) {
      pieces.push({ a, b, after: false });
    } else if (a >= preferred) {
      pieces.push({ a, b, after: true });
    } else {
      pieces.push({ a: preferred, b, after: true });
      if (preferred > a) pieces.push({ a, b: preferred, after: false });
    }
  });

  const ordered = [...pieces.filter((p) => p.after), ...pieces.filter((p) => !p.after)];
  const hit = ordered.find((p) => p.b - p.a >= duration);
  return hit ? [hit.a, hit.a + duration] : null;
};

/* ---------------- Gemini call ---------------- */

// AI ke jawab me se JSON nikalta hai (markdown ya extra text ho to bhi)
const parseJson = (raw) => {
  const s = String(raw)
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('AI did not return JSON');
  return JSON.parse(s.slice(start, end + 1));
};

const callGemini = async (prompt, attempts = 2) => {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error('GOOGLE_API_KEY is missing in server/.env');

  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error?.message || `Gemini API error (${res.status})`);

      const text = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
      if (!text) throw new Error('AI returned an empty response');
      return parseJson(text);
    } catch (err) {
      lastError = err; // ek baar dobara koshish karenge
    }
  }
  throw lastError;
};

/* ---------------- 1) Syllabus extraction ---------------- */

export const extractSyllabus = async (text, subjectHint = '') => {
  const clean = String(text || '').slice(0, 30000);

  const prompt = `
You are an academic syllabus analyzer. Read the syllabus text and return ONLY a JSON object:
{
  "deadline": "YYYY-MM-DD or null (exam or completion date, only if the text mentions one)",
  "subjects": [
    {
      "name": "Subject name",
      "code": "subject code or empty string",
      "topics": [
        { "chapter": number or null, "title": "Topic title", "subtopics": ["..."] }
      ]
    }
  ]
}
Rules:
- Include every subject, chapter and topic present in the text. Do not invent topics that are not in the text.
- If there are no chapter numbers, use null.
- List subtopics only if the text contains them, otherwise use [].
${subjectHint ? `- Subject hint: ${subjectHint}` : ''}

Syllabus text:
"""
${clean}
"""`;

  const parsed = await callGemini(prompt);

  const subjects = (Array.isArray(parsed.subjects) ? parsed.subjects : [])
    .map((s) => ({
      name: String(s.name || subjectHint || 'General').trim(),
      code: s.code ? String(s.code) : '',
      topics: (Array.isArray(s.topics) ? s.topics : [])
        .filter((t) => t && t.title)
        .map((t) => ({
          chapter: t.chapter ?? null,
          title: String(t.title).trim(),
          subtopics: Array.isArray(t.subtopics) ? t.subtopics.map(String) : [],
        })),
    }))
    .filter((s) => s.topics.length > 0);

  if (subjects.length === 0) {
    throw new Error('No subjects or topics could be found in the syllabus text');
  }

  return { subjects, deadline: parsed.deadline || null };
};

/* ---------------- 2) Study plan ---------------- */

// AI sirf difficulty aur kitne ghante lagenge, ye batata hai
const getEstimates = async (subjects, profile, sessionMinutes) => {
  try {
    const list = subjects.map((s) => ({ name: s.name, topics: s.topics.map((t) => t.title) }));
    const challenges = (profile.selfReportedChallenges || []).join(', ') || 'none';
    const examInfo = JSON.stringify(
      (profile.examDates || []).map((e) => ({ subject: e.subject, priority: e.priority }))
    );

    const prompt = `
You help plan study time. For every topic below, estimate its difficulty (1 = easy, 5 = very hard)
and the hours a student needs to learn it (between 0.5 and 6). One study session is ${sessionMinutes} minutes.
Also give each subject a priority from 1 to 5 (5 = study first) and one sentence as the overall goal.

Student: level=${profile.academicLevel}, course=${profile.course}, challenges=${challenges}.
Exam priorities: ${examInfo}

Return ONLY JSON:
{
  "overallGoal": "one sentence",
  "subjects": [
    { "name": "...", "priority": 1-5, "topics": [ { "title": "...", "difficulty": 1-5, "hours": number } ] }
  ]
}
Keep the same subject names, topic titles and order as given.

Syllabus:
${JSON.stringify(list)}`;

    return await callGemini(prompt);
  } catch (err) {
    console.warn('AI estimates failed, using default estimates:', err.message);
    return { overallGoal: '', subjects: [] };
  }
};

export const generateStudyPlan = async (profile, syllabusData, options = {}) => {
  const subjects = (syllabusData?.subjects || []).filter((s) => (s.topics || []).length > 0);
  if (subjects.length === 0) {
    throw new Error('No topics found in the syllabus. Upload and extract the syllabus first.');
  }

  const warnings = [];
  const requestedSession = Number(options.preferredSessionDuration || profile.preferredSessionDuration) || 45;
  const dailyHours = Number(options.dailyStudyHours || profile.availableStudyHours) || 5;
  const dailyMinutes = dailyHours * 60;
  const today = startOfToday();

  // Class timings aur padhai ka time
  const { from: windowStart, to: windowEnd } = getStudyWindow(profile);
  const classBlocks = buildClassBlocks(profile);
  const maxGap = largestWeeklyGap(classBlocks, windowStart, windowEnd);
  const sessionMinutes = Math.max(20, Math.min(requestedSession, maxGap));
  const preferred = START_MINUTES[profile.preferredStudyTiming] ?? START_MINUTES.any;

  if (sessionMinutes < requestedSession) {
    warnings.push(
      `Your free time between classes is at most ${maxGap} minutes, so study sessions were shortened to ${sessionMinutes} minutes.`
    );
  }

  // Deadline: pehle options wali date, nahi to sabse nazdeeki exam
  const examDates = (profile.examDates || [])
    .filter((e) => e.date)
    .map((e) => new Date(e.date))
    .filter((d) => !isNaN(d))
    .sort((a, b) => a - b);
  let deadline = options.targetCompletionDate ? new Date(options.targetCompletionDate) : examDates[0] || null;
  if (deadline && isNaN(deadline)) deadline = null;
  const availableDays = deadline ? Math.max(0, Math.round((deadline - today) / DAY_MS)) : null;

  // AI se estimates lo
  const ai = await getEstimates(subjects, profile, sessionMinutes);

  const queues = subjects
    .map((s, si) => {
      const aiSub = (ai.subjects || []).find((a) => a.name === s.name) || (ai.subjects || [])[si] || {};
      return {
        name: s.name,
        priority: clamp(Number(aiSub.priority) || 3, 1, 5),
        topics: s.topics.map((t, ti) => {
          const est = (aiSub.topics || []).find((x) => x.title === t.title) || (aiSub.topics || [])[ti] || {};
          const hours = clamp(Number(est.hours) || sessionMinutes / 60, 0.5, 6);
          return {
            title: t.title,
            chapter: t.chapter ?? null,
            difficulty: clamp(Number(est.difficulty) || 3, 1, 5),
            minutes: Math.round(hours * 60),
          };
        }),
      };
    })
    .sort((a, b) => b.priority - a.priority);

  // Subjects ko baari-baari se lagao, taaki ek subject akhir tak na latke
  const ordered = [];
  const maxLen = Math.max(...queues.map((q) => q.topics.length));
  for (let i = 0; i < maxLen; i++) {
    queues.forEach((q) => {
      if (q.topics[i]) ordered.push({ subject: q.name, ...q.topics[i] });
    });
  }

  // Har topic ko study sessions me todo
  const studyQueue = [];
  ordered.forEach((t) => {
    const parts = Math.max(1, Math.ceil(t.minutes / sessionMinutes));
    for (let p = 1; p <= parts; p++) {
      const duration = p < parts ? sessionMinutes : t.minutes - sessionMinutes * (parts - 1) || sessionMinutes;
      studyQueue.push({ subject: t.subject, topic: t.title, duration, part: p, parts, last: p === parts });
    }
  });
  const totalStudyMinutes = studyQueue.reduce((sum, item) => sum + item.duration, 0);

  // Din-ba-din schedule banao
  const days = [];
  const revisionDue = {};
  const revisionSchedule = [];
  const subjectEnd = {};
  const revisionMinutes = Math.max(15, Math.round(sessionMinutes / 2));
  let pendingRevisions = 0;
  let carry = [];
  let qi = 0;
  let studyEndIndex = 0;
  let dayIndex = 0;

  while ((qi < studyQueue.length || pendingRevisions > 0) && dayIndex < MAX_DAYS) {
    const date = addDays(today, dayIndex);
    const key = fmt(date);
    const tasks = [];
    let used = 0;

    // Aaj ke class ke time (aur unke aas-paas ka gap) busy hain
    const busy = (classBlocks[DAY_NAMES[date.getDay()]] || []).map(([a, b]) => [
      a - CLASS_BUFFER,
      b + CLASS_BUFFER,
    ]);

    // Ek session ke liye jagah dhundkar usse din me jod deta hai
    const tryAdd = (task) => {
      const slot = placeInDay(busy, task.duration, windowStart, windowEnd, preferred);
      if (!slot) return false;
      busy.push([slot[0], slot[1] + BREAK_MIN]);
      tasks.push({
        ...task,
        startTime: toHHMM(slot[0]),
        endTime: toHHMM(slot[1]),
        completed: false,
        status: 'pending',
      });
      used += task.duration;
      return true;
    };

    // 1) Aaj ki revision (din ka ~30% tak)
    const dueToday = [...carry, ...(revisionDue[key] || [])];
    carry = [];
    const revisionCap = Math.floor(dailyMinutes * 0.3);
    dueToday.forEach((r) => {
      const fits = used === 0 || used + revisionMinutes <= revisionCap;
      const added =
        fits &&
        tryAdd({
          title: `Revision: ${r.topic}`,
          subject: r.subject,
          topic: r.topic,
          taskType: 'revision',
          duration: revisionMinutes,
        });

      if (added) {
        pendingRevisions -= 1;
        revisionSchedule.push({ topicTitle: r.topic, subject: r.subject, date: key });
      } else {
        carry.push(r);
      }
    });

    // 2) Har hafte ke aakhri din practice test
    if (dayIndex % 7 === 6 && qi > 0) {
      const dur = Math.min(60, dailyMinutes - used);
      if (dur >= 20) {
        tryAdd({
          title: 'Weekly practice test',
          subject: 'All subjects',
          topic: 'Weekly review',
          taskType: 'assessment',
          duration: dur,
        });
      }
    }

    // 3) Naye topics padhna
    while (qi < studyQueue.length) {
      const item = studyQueue[qi];
      if (used > 0 && used + item.duration > dailyMinutes) break;

      const added = tryAdd({
        title: item.parts > 1 ? `Study: ${item.topic} (${item.part}/${item.parts})` : `Study: ${item.topic}`,
        subject: item.subject,
        topic: item.topic,
        taskType: 'study',
        duration: item.duration,
      });
      if (!added) break; // aaj jagah nahi, kal try karenge

      subjectEnd[item.subject] = key;
      qi += 1;

      // Topic khatam hone ke 2 aur 7 din baad revision lagao
      if (item.last) {
        [2, 7].forEach((offset) => {
          const rd = addDays(date, offset);
          if (!deadline || rd < deadline) {
            (revisionDue[fmt(rd)] ||= []).push({ subject: item.subject, topic: item.topic });
            pendingRevisions += 1;
          }
        });
      }
      if (qi === studyQueue.length) studyEndIndex = dayIndex;
    }

    // Din ke tasks ko time ke hisaab se lagao
    if (tasks.length > 0) {
      tasks.sort((a, b) => a.startTime.localeCompare(b.startTime));
      days.push({
        _i: dayIndex,
        date: key,
        tasks,
        totalEstimatedHours: Math.round((used / 60) * 10) / 10,
      });
    }

    dayIndex += 1;
  }

  // Realism check: exam date aur ghante match karte hain ya nahi
  const plannedDays = studyEndIndex + 1;
  let feasible = true;

  if (qi < studyQueue.length) {
    feasible = false;
    warnings.push(
      'The syllabus could not be fully scheduled with your classes and free time. Increase daily hours or reduce the scope.'
    );
  }
  if (deadline) {
    if (availableDays <= 0) {
      feasible = false;
      warnings.push('Your exam or deadline date is today or already passed. Please check the date.');
    } else if (plannedDays > availableDays) {
      feasible = false;
      const needed = Math.ceil(((totalStudyMinutes * 1.3) / 60 / availableDays) * 10) / 10;
      warnings.push(
        `At ${dailyHours}h/day the syllabus needs about ${plannedDays} days, but only ${availableDays} days are left. ` +
          `Try about ${needed}h/day, or study the highest priority topics first.`
      );
    }
  }

  // Weekly schedule
  const weeksMap = new Map();
  days.forEach((d) => {
    const w = Math.floor(d._i / 7);
    if (!weeksMap.has(w)) {
      weeksMap.set(w, { week: w + 1, startDate: d.date, endDate: d.date, minutes: 0, subj: {} });
    }
    const wk = weeksMap.get(w);
    wk.endDate = d.date;
    d.tasks.forEach((t) => {
      wk.minutes += t.duration;
      if (t.taskType === 'study') {
        wk.subj[t.subject] ||= {};
        wk.subj[t.subject][t.topic] ||= new Set();
        wk.subj[t.subject][t.topic].add(d.date);
      }
    });
  });

  const weeklySchedule = [...weeksMap.values()].map((wk) => ({
    week: wk.week,
    weekNumber: wk.week,
    startDate: wk.startDate,
    endDate: wk.endDate,
    subjects: Object.entries(wk.subj).map(([subjectName, topics]) => ({
      subjectName,
      topics: Object.entries(topics).map(([title, set]) => ({ title, estimatedDays: set.size })),
    })),
    totalEstimatedHours: Math.round((wk.minutes / 60) * 10) / 10,
    completed: false,
  }));

  // Subject-wise goals
  const subjectGoals = queues.map((q) => {
    const end = subjectEnd[q.name] || null;
    const daysToEnd = end ? Math.round((new Date(`${end}T00:00:00`) - today) / DAY_MS) + 1 : 0;
    return {
      subjectName: q.name,
      totalTopics: q.topics.length,
      targetTopics: q.topics.length,
      completedTopics: 0,
      progressPercentage: 0,
      priority: q.priority,
      estimatedWeeks: Math.max(1, Math.ceil(daysToEnd / 7)),
      targetCompletionDate: end,
    };
  });

  const totalTopics = ordered.length;
  const lastStudyDate = days.length ? days[days.length - 1].date : null;
  const overallGoal =
    ai.overallGoal ||
    `Complete ${totalTopics} topics across ${subjects.length} subject(s)${lastStudyDate ? ` by ${lastStudyDate}` : ''}.`;

  return {
    overallGoal,
    subjectGoals,
    weeklySchedule,
    dailyTasks: days.map(({ _i, ...day }) => day),
    revisionSchedule,
    overallProgress: 0,
    realism: {
      feasible,
      availableDays,
      plannedDays,
      dailyHours,
      classesRespected: Object.keys(classBlocks).length > 0,
    },
    warnings,
  };
};

/* ---------------- 3) Study suggestions ---------------- */

export const getStudySuggestions = async (currentProgress, profile, completedTopics = []) => {
  const prompt = `
You are a study coach. Give short, practical suggestions based on the student's progress.

PROGRESS: overall ${currentProgress.overallProgress || 0}%, completed tasks ${currentProgress.completedTopics || 0},
remaining tasks ${currentProgress.remainingTopics || 0}, days elapsed ${currentProgress.daysElapsed || 0},
days remaining ${currentProgress.daysRemaining || 0}.
STUDENT: level=${profile.academicLevel}, challenges=${JSON.stringify(profile.selfReportedChallenges || [])},
session length=${profile.preferredSessionDuration} minutes.
RECENTLY COMPLETED: ${JSON.stringify(completedTopics.slice(-5))}

Return ONLY JSON:
{
  "topicBreakdown": { "largeTopicsBreakdown": ["..."] },
  "revisionRecommendations": { "extraRevisionHours": number, "topicsNeedingRevision": ["..."] },
  "planAdjustments": { "increaseDailyHours": number, "decreaseDailyHours": number, "restDaysAdded": number },
  "motivationAndTips": ["3 to 5 concrete tips"],
  "warningFlags": ["warnings about burnout, overdue work or not enough time"]
}`;

  const s = await callGemini(prompt);
  return {
    topicBreakdown: s.topicBreakdown || { largeTopicsBreakdown: [] },
    revisionRecommendations: s.revisionRecommendations || { extraRevisionHours: 0, topicsNeedingRevision: [] },
    planAdjustments: s.planAdjustments || {},
    motivationAndTips: Array.isArray(s.motivationAndTips) ? s.motivationAndTips : [],
    warningFlags: Array.isArray(s.warningFlags) ? s.warningFlags : [],
  };
};

export default {
  extractSyllabus,
  generateStudyPlan,
  getStudySuggestions,
};