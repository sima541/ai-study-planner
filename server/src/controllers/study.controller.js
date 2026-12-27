import StudentProfile from '../models/StudentProfile.js';
import Subject from '../models/Subject.js';
import StudyPlan from '../models/StudyPlan.js';
import aiService from '../services/aiService.js';
import { extractTextFromFile } from '../services/fileText.js';
import { rescheduleMissedTasks } from '../services/rescheduler.js';
const todayKey = () => {
  const n = new Date();
  const pad = (x) => String(x).padStart(2, '0');
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
};

// Plan ke tasks dekhkar progress aur subject-wise completion nikalta hai
const recalculateProgress = (plan) => {
  let total = 0;
  let done = 0;
  const topicState = {};

  plan.dailyTasks.forEach((day) => {
    day.tasks.forEach((task) => {
      total += 1;
      if (task.completed) done += 1;

      if (task.taskType === 'study') {
        const key = `${task.subject}||${task.topic}`;
        topicState[key] ||= { subject: task.subject, total: 0, done: 0 };
        topicState[key].total += 1;
        if (task.completed) topicState[key].done += 1;
      }
    });
  });

  plan.overallProgress = total > 0 ? Math.round((done / total) * 100) : 0;

  // Topic tabhi complete jab uske saare study sessions complete hon
  plan.subjectGoals.forEach((goal) => {
    const topics = Object.values(topicState).filter((t) => t.subject === goal.subjectName);
    const completed = topics.filter((t) => t.done === t.total).length;
    goal.completedTopics = completed;
    goal.progressPercentage = goal.targetTopics
      ? Math.round((completed / goal.targetTopics) * 100)
      : 0;
  });

  return { total, done };
};

/* ---------------- Student profile ---------------- */

export const getStudentProfile = async (req, res) => {
  try {
    const profile = await StudentProfile.findOne({ user: req.user.id });

    if (!profile) {
      return res
        .status(404)
        .json({ message: 'Student profile not found. Please complete the profile setup.' });
    }

    res.status(200).json({ message: 'Student profile retrieved successfully', profile });
  } catch (error) {
    console.error('Get student profile error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const updateStudentProfile = async (req, res) => {
  try {
    const updates = { ...req.body };
    delete updates._id;
    delete updates.user;

    let profile = await StudentProfile.findOne({ user: req.user.id });

    if (!profile) {
      profile = new StudentProfile({ user: req.user.id, ...updates });
    } else {
      Object.assign(profile, updates);
    }

    await profile.save();

    res.status(200).json({ message: 'Student profile updated successfully', profile });
  } catch (error) {
    console.error('Update student profile error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/* ---------------- Syllabus ---------------- */

// Text se subjects aur topics nikalta hai aur save karta hai
// Upload hui file se sirf text nikalta hai (AI analysis alag step me hota hai)
export const extractTextFromUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file received. Please choose a file.' });
    }

    const text = await extractTextFromFile(req.file);

    res.status(200).json({
      message: 'Text extracted',
      filename: req.file.originalname,
      characters: text.length,
      text,
    });
  } catch (error) {
    console.error('Extract text error:', error);
    res.status(400).json({ message: error.message || 'Could not read this file.' });
  }
};
export const uploadSyllabus = async (req, res) => {
  try {
    const { text, subjectHint } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ message: 'Please paste the syllabus text first.' });
    }

    const extractedData = await aiService.extractSyllabus(text, subjectHint);

    const parsedDeadline = extractedData.deadline ? new Date(extractedData.deadline) : null;
    const deadline = parsedDeadline && !isNaN(parsedDeadline) ? parsedDeadline : undefined;

    const subjectsCreated = [];
    const subjectsUpdated = [];

    for (const subjectData of extractedData.subjects) {
      const existing = await Subject.findOne({ user: req.user.id, name: subjectData.name });

      if (existing) {
        existing.code = subjectData.code || existing.code;
        existing.syllabusData = subjectData;
        if (deadline) existing.deadline = deadline;
        await existing.save();
        subjectsUpdated.push(subjectData.name);
      } else {
        await Subject.create({
          user: req.user.id,
          name: subjectData.name,
          code: subjectData.code,
          syllabusData: subjectData,
          deadline,
        });
        subjectsCreated.push(subjectData.name);
      }
    }

    res.status(200).json({
      message: 'Syllabus extracted and saved successfully',
      extractedData,
      subjectsCreated,
      subjectsUpdated,
    });
  } catch (error) {
    console.error('Upload syllabus error:', error);
    res.status(500).json({ message: 'Failed to extract syllabus. ' + error.message });
  }
};

// Student ne review/edit ke baad jo syllabus final kiya, use save karta hai
export const saveSyllabus = async (req, res) => {
  try {
    const { subjects } = req.body;

    if (!Array.isArray(subjects) || subjects.length === 0) {
      return res.status(400).json({ message: 'No subjects to save.' });
    }

    const names = [];

    for (const s of subjects) {
      const name = String(s.name || '').trim();
      if (!name) continue;

      names.push(name);
      const data = {
        name,
        code: s.code || '',
        topics: (s.topics || []).filter((t) => t && t.title && String(t.title).trim()),
      };

      await Subject.findOneAndUpdate(
        { user: req.user.id, name },
        { $set: { code: data.code, syllabusData: data }, $setOnInsert: { user: req.user.id, name } },
        { upsert: true, new: true }
      );
    }

    // Jo subjects ab list me nahi hain, unhe hata do
    await Subject.deleteMany({ user: req.user.id, name: { $nin: names } });

    res.status(200).json({ message: 'Syllabus saved', subjects: names });
  } catch (error) {
    console.error('Save syllabus error:', error);
    res.status(500).json({ message: 'Failed to save syllabus. ' + error.message });
  }
};

/* ---------------- Study plan ---------------- */

export const generateStudyPlan = async (req, res) => {
  try {
    const profile = await StudentProfile.findOne({ user: req.user.id });

    if (!profile) {
      return res
        .status(404)
        .json({ message: 'Student profile not found. Please complete profile setup first.' });
    }

    const subjects = await Subject.find({ user: req.user.id });

    if (subjects.length === 0) {
      return res.status(400).json({ message: 'No subjects found. Please upload syllabus first.' });
    }

    // Topics Subject.syllabusData me save hote hain
    const syllabusData = {
      subjects: subjects.map((s) => ({
        name: s.name,
        code: s.code,
        topics: s.syllabusData?.topics || [],
      })),
    };

    const { targetCompletionDate, dailyStudyHours, preferredSessionDuration } = req.body || {};

    const plan = await aiService.generateStudyPlan(profile, syllabusData, {
      targetCompletionDate,
      dailyStudyHours,
      preferredSessionDuration,
    });

    // Purana plan hatao aur naya save karo
    await StudyPlan.deleteMany({ user: req.user.id });

    const saved = await StudyPlan.create({
      user: req.user.id,
      profile: profile._id,
      syllabus: syllabusData,
      overallGoal: plan.overallGoal,
      subjectGoals: plan.subjectGoals,
      weeklySchedule: plan.weeklySchedule,
      dailyTasks: plan.dailyTasks,
      revisionSchedule: plan.revisionSchedule,
      realism: plan.realism,
      warnings: plan.warnings,
      overallProgress: 0,
      targetCompletionDate: targetCompletionDate || undefined,
      status: 'active',
    });

    res.status(201).json({ message: 'Study plan generated successfully', plan: saved });
  } catch (error) {
    console.error('Generate study plan error:', error);
    res.status(500).json({ message: 'Failed to generate study plan. ' + error.message });
  }
};

export const getStudyPlan = async (req, res) => {
  try {
    const plan = await StudyPlan.findOne({ user: req.user.id });

    if (!plan) {
      return res.status(404).json({ message: 'No study plan found. Generate a plan first.' });
    }

    const { total, done } = recalculateProgress(plan);

    res.status(200).json({
      message: 'Study plan retrieved successfully',
      plan: { ...plan.toObject(), completedTasks: done, totalTasks: total },
    });
  } catch (error) {
    console.error('Get study plan error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

// Task tick ya untick karna
export const updateTaskStatus = async (req, res) => {
  try {
    const { taskId } = req.params;
    const completed = Boolean(req.body.completed);

    const plan = await StudyPlan.findOne({ user: req.user.id });
    if (!plan) {
      return res.status(404).json({ message: 'No study plan found.' });
    }

    let task = null;
    for (const day of plan.dailyTasks) {
      task = day.tasks.id(taskId);
      if (task) break;
    }

    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    task.completed = completed;
    task.status = completed ? 'completed' : 'pending';
    task.completedAt = completed ? new Date() : undefined;

    recalculateProgress(plan);
    await plan.save();

    res.status(200).json({
      message: 'Task updated',
      overallProgress: plan.overallProgress,
    });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ message: 'Failed to update task.' });
  }
};

/* ---------------- Suggestions ---------------- */

export const getStudySuggestions = async (req, res) => {
  try {
    const profile = await StudentProfile.findOne({ user: req.user.id });
    if (!profile) {
      return res.status(404).json({ message: 'Profile not found' });
    }

    const plan = await StudyPlan.findOne({ user: req.user.id });
    if (!plan) {
      return res.status(404).json({ message: 'No study plan found. Generate a plan first.' });
    }

    const { total, done } = recalculateProgress(plan);
    const today = todayKey();

    const recentlyCompleted = [];
    plan.dailyTasks.forEach((day) =>
      day.tasks.forEach((t) => {
        if (t.completed) {
          recentlyCompleted.push({ title: t.topic, subject: t.subject, completedAt: t.completedAt });
        }
      })
    );
    recentlyCompleted.sort((a, b) => new Date(b.completedAt || 0) - new Date(a.completedAt || 0));

    const suggestions = await aiService.getStudySuggestions(
      {
        overallProgress: plan.overallProgress,
        completedTopics: done,
        remainingTopics: total - done,
        daysElapsed: plan.dailyTasks.filter((d) => d.date <= today).length,
        daysRemaining: plan.dailyTasks.filter((d) => d.date > today).length,
      },
      profile,
      recentlyCompleted.slice(0, 5)
    );

    res.status(200).json({ message: 'Study suggestions retrieved successfully', suggestions });
  } catch (error) {
    console.error('Get study suggestions error:', error);
    res.status(500).json({ message: 'Failed to get suggestions. ' + error.message });
  }
};
/* ---------------- Self-adjusting plan ---------------- */

// Missed tasks ko aage ke dino me dobara baant deta hai
export const adjustStudyPlan = async (req, res) => {
  try {
    const plan = await StudyPlan.findOne({ user: req.user.id });
    if (!plan) {
      return res.status(404).json({ message: 'No study plan found. Generate a plan first.' });
    }

    const profile = await StudentProfile.findOne({ user: req.user.id });
    if (!profile) {
      return res.status(404).json({ message: 'Student profile not found.' });
    }

    // Demo ke liye: production ke bahar "aaj ki tarikh" body se bheji ja sakti hai
    const simulated = req.body?.today;
    const today =
      process.env.NODE_ENV !== 'production' && /^\d{4}-\d{2}-\d{2}$/.test(simulated || '')
        ? simulated
        : todayKey();

    // Deadline: plan ki target date, nahi to sabse nazdeeki exam
    const isoDay = (d) => d.toISOString().slice(0, 10);
    const nearestExam = (profile.examDates || [])
      .filter((e) => e.date)
      .map((e) => new Date(e.date))
      .filter((d) => !isNaN(d))
      .sort((a, b) => a - b)[0];
    const deadlineDate = plan.targetCompletionDate || nearestExam || null;
    const deadline = deadlineDate ? isoDay(new Date(deadlineDate)) : null;

    const result = rescheduleMissedTasks({
      days: plan.toObject().dailyTasks,
      dailyHours: profile.availableStudyHours,
      preferredTiming: profile.preferredStudyTiming,
      deadline,
      today,
    });

    if (!result.changed) {
      return res.status(200).json({
        message: result.summary.message,
        summary: result.summary,
        plan: plan.toObject(),
      });
    }

    plan.dailyTasks = result.days;
    plan.weeklySchedule = result.weeklySchedule;
    plan.warnings = result.warnings;

    const { total, done } = recalculateProgress(plan);
    await plan.save();

    res.status(200).json({
      message: result.summary.message,
      summary: result.summary,
      plan: { ...plan.toObject(), completedTasks: done, totalTasks: total },
    });
  } catch (error) {
    console.error('Adjust study plan error:', error);
    res.status(500).json({ message: 'Failed to adjust the study plan. ' + error.message });
  }
};