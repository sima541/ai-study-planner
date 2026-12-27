import path from 'path';
import mammoth from 'mammoth';
// Seedha lib wali file import karte hain, warna pdf-parse start hote hi ek test file dhundhta hai
import pdfParse from 'pdf-parse/lib/pdf-parse.js';

const TEXT_EXTENSIONS = ['.txt', '.md', '.csv'];

// Upload hui file se plain text nikalta hai
export const extractTextFromFile = async (file) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  let text = '';

  if (ext === '.pdf') {
    const data = await pdfParse(file.buffer);
    text = data.text;
  } else if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    text = result.value;
  } else if (TEXT_EXTENSIONS.includes(ext)) {
    text = file.buffer.toString('utf8');
  } else {
    throw new Error(`Unsupported file type "${ext || 'unknown'}". Please use PDF, DOCX, TXT, MD or CSV.`);
  }

  // Faltu khali lines hatao
  text = text
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (text.length < 20) {
    throw new Error(
      'No readable text found in this file. If it is a scanned PDF or an image, please type or paste the text instead.'
    );
  }

  return text;
};