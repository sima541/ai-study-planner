import { Router } from 'express';
import {
  getStudentProfile,
  updateStudentProfile,
  extractTextFromUpload,
  uploadSyllabus,
  saveSyllabus,
  generateStudyPlan,
  getStudyPlan,
  updateTaskStatus,
  adjustStudyPlan,
  getStudySuggestions,
} from '../controllers/study.controller.js';
import { authenticate } from '../middleware/auth.js';
import { uploadSyllabusFile } from '../middleware/upload.js';

const router = Router();

router.get('/student-profile', authenticate, getStudentProfile);
router.put('/student-profile', authenticate, updateStudentProfile);

router.post('/syllabus/extract-text', authenticate, uploadSyllabusFile, extractTextFromUpload);
router.post('/syllabus/upload', authenticate, uploadSyllabus);
router.put('/syllabus', authenticate, saveSyllabus);

router.post('/plan/generate', authenticate, generateStudyPlan);
router.get('/plan', authenticate, getStudyPlan);
router.patch('/plan/tasks/:taskId', authenticate, updateTaskStatus);
router.post('/plan/adjust', authenticate, adjustStudyPlan);

router.post('/suggestions', authenticate, getStudySuggestions);

export default router;