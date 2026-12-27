import mongoose from 'mongoose';

// Plan ke andar ka ek task (ek study session, revision ya test)
const taskSchema = new mongoose.Schema({
  title: String,
  subject: String,
  topic: String,
  taskType: {
    type: String,
    enum: ['study', 'revision', 'practice', 'assessment'],
    default: 'study',
  },
  duration: Number, // minutes
  startTime: String, // "HH:MM"
  endTime: String,
  completed: { type: Boolean, default: false },
  status: {
    type: String,
    enum: ['pending', 'completed', 'missed'],
    default: 'pending',
  },
  completedAt: Date,
  rescheduledFrom: String,
});

const studyPlanSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    profile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudentProfile',
      required: true,
    },
    syllabus: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    overallGoal: String,
    subjectGoals: [
      {
        subjectName: String,
        totalTopics: { type: Number, default: 0 },
        targetTopics: { type: Number, default: 0 },
        completedTopics: { type: Number, default: 0 },
        progressPercentage: { type: Number, default: 0 },
        priority: Number,
        estimatedWeeks: Number,
        targetCompletionDate: String,
      },
    ],
    weeklySchedule: [
      {
        week: Number,
        weekNumber: Number,
        startDate: String,
        endDate: String,
        subjects: [
          {
            subjectName: String,
            topics: [{ title: String, estimatedDays: Number }],
          },
        ],
        totalEstimatedHours: Number,
        completed: { type: Boolean, default: false },
      },
    ],
    dailyTasks: [
      {
        date: String, // "YYYY-MM-DD"
        tasks: [taskSchema],
        totalEstimatedHours: { type: Number, default: 0 },
      },
    ],
    revisionSchedule: [
      {
        topicTitle: String,
        subject: String,
        date: String,
      },
    ],
    realism: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    warnings: [String],
    overallProgress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'paused'],
      default: 'active',
    },
    targetCompletionDate: Date,
  },
  { timestamps: true }
);

export default mongoose.model('StudyPlan', studyPlanSchema);