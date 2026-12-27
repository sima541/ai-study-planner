import path from 'path';
import multer from 'multer';

const ALLOWED = ['.pdf', '.docx', '.txt', '.md', '.csv'];

// File disk par save nahi hoti, sirf memory me padhi jati hai
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED.includes(ext)) {
      return cb(new Error('Unsupported file type. Please upload a PDF, DOCX, TXT, MD or CSV file.'));
    }
    cb(null, true);
  },
});

export const uploadSyllabusFile = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'File is too large. Maximum size is 10 MB.'
          : err.message || 'File upload failed.';
      return res.status(400).json({ message });
    }
    next();
  });
};