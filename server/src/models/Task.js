import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    studyPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudyPlan',
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
    },
    description: {
      type: String,
    },
    subject: {
      type: String,
      trim: true,
    },
    topic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topic',
    },
    type: {
      type: String,
      enum: [
        'study',
        'revision',
        'practice',
        'assessment',
        'break',
        'milestone',
      ],
      default: 'study',
    },
    priority: {
      type: Number,
      min: 1,
      max: 5,
      default: 3,
    },
    estimatedDuration: {
      type: Number,
      min: 0,
      default: 30,
    },
    actualDuration: {
      type: Number,
    },
    deadline: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'skipped'],
      default: 'pending',
    },
    orderIndex: {
      type: Number,
      default: 0,
    },
    dependsOn: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task',
      },
    ],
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

export default mongoose.model('Task', taskSchema);