import mongoose from 'mongoose';

const studentProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    academicLevel: {
      type: String,
      enum: ['high_school', 'undergraduate', 'graduate', 'professional'],
      required: [true, 'Academic level is required'],
    },
    course: {
      type: String,
      required: [true, 'Course name is required'],
    },
    year: {
      type: Number,
      min: 1,
      max: 6,
    },
    subjects: [
      {
        name: {
          type: String,
          required: true,
        },
        code: {
          type: String,
        },
        targetGrade: {
          type: String,
        },
        examDate: {
          type: Date,
        },
      },
    ],
    dailySchedule: {
      wakeUp: {
        type: String,
        default: '07:00',
      },
      sleep: {
        type: String,
        default: '23:00',
      },
      classes: [
        {
          name: {
            type: String,
          },
          startTime: {
            type: String,
          },
          endTime: {
            type: String,
          },
          days: {
            type: [String],
            enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
          },
        },
      ],
    },
    availableStudyHours: {
      type: Number,
      min: 0,
      default: 5,
    },
    preferredStudyTiming: {
      type: String,
      enum: ['morning', 'afternoon', 'evening', 'any'],
      default: 'any',
    },
    preferredSessionDuration: {
      type: Number,
      min: 10,
      max: 180,
      default: 45,
    },
    learningPreferences: {
      style: {
        type: String,
        enum: ['visual', 'auditory', 'reading_writing', 'kinesthetic'],
      },
      environment: {
        type: String,
      },
    },
    selfReportedChallenges: [
      {
        type: String,
        enum: [
          'procrastination',
          'difficulty_concept',
          'time_management',
          'information_overload',
          'test_anxiety',
          'distractions',
        ],
      },
    ],
    examDates: [
      {
        subject: {
          type: String,
        },
        date: {
          type: Date,
        },
        priority: {
          type: Number,
          min: 1,
          max: 5,
          default: 3,
        },
      },
    ],
    academicTargets: {
      type: String,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.model('StudentProfile', studentProfileSchema);