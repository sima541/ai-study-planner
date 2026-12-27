import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const STORAGE_KEY = 'study-planner-syllabus';
const MAX_FILE_MB = 10;
const AI_TEXT_LIMIT = 30000;

const inputClass =
  'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500';

export const SyllabusPage = () => {
  const [formData, setFormData] = useState({
    text: '',
    subjectHint: '',
    syllabusType: 'manual',
  });
  const [extracted, setExtracted] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadedName, setUploadedName] = useState('');
  const [error, setError] = useState('');
  const [reviewMode, setReviewMode] = useState(false);
  const navigate = useNavigate();

  // Pehle ka saved data wapas lao
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.formData) setFormData(parsed.formData);
        if (parsed.extracted) setExtracted(parsed.extracted);
        setSubjects(parsed.subjects || []);
      }
    } catch {
      // kharab saved data ko ignore karo
    }
  }, []);

  // Jab bhi extracted data badle (edit ke baad bhi), save kar do
  useEffect(() => {
    if (extracted) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ formData, extracted, subjects }));
    }
  }, [extracted, formData, subjects]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // File server par bhejo, wahan se text wapas aayega aur box me bhar jayega
  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // wahi file dobara chunna ho to bhi chale
    if (!file) return;

    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setError(`File is too large. Maximum size is ${MAX_FILE_MB} MB.`);
      return;
    }

    setUploading(true);
    setError('');
    setUploadedName('');

    try {
      const body = new FormData();
      body.append('file', file);
      const res = await axios.post('/api/study/syllabus/extract-text', body, {
        withCredentials: true,
      });

      setFormData((prev) => ({
        ...prev,
        text: res.data.text,
        syllabusType: file.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'manual',
      }));
      setUploadedName(`${file.name} (${res.data.characters.toLocaleString()} characters read)`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not read this file. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const extractSyllabus = async (e) => {
    if (e) e.preventDefault();

    if (!formData.text.trim()) {
      setError('Please paste your syllabus or upload a file first.');
      return;
    }

    setLoading(true);
    setLoadingText('Extracting topics with AI... this can take up to a minute.');
    setError('');

    try {
      const result = await axios.post(
        '/api/study/syllabus/upload',
        {
          text: formData.text,
          subjectHint: formData.subjectHint,
          syllabusType: formData.syllabusType,
        },
        { withCredentials: true }
      );

      setExtracted(result.data.extractedData);
      setSubjects(result.data.subjectsCreated || []);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to extract syllabus. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  /* ---------- review / edit helpers ---------- */

  const updateSubjects = (mapper) => {
    setExtracted((prev) => ({ ...prev, subjects: mapper(prev.subjects || []) }));
  };

  const renameSubject = (sIdx, name) =>
    updateSubjects((list) => list.map((s, i) => (i === sIdx ? { ...s, name } : s)));

  const renameTopic = (sIdx, tIdx, title) =>
    updateSubjects((list) =>
      list.map((s, i) =>
        i !== sIdx
          ? s
          : { ...s, topics: (s.topics || []).map((t, j) => (j === tIdx ? { ...t, title } : t)) }
      )
    );

  const removeTopic = (sIdx, tIdx) =>
    updateSubjects((list) =>
      list.map((s, i) =>
        i !== sIdx ? s : { ...s, topics: (s.topics || []).filter((_, j) => j !== tIdx) }
      )
    );

  const addTopic = (sIdx) =>
    updateSubjects((list) =>
      list.map((s, i) =>
        i !== sIdx
          ? s
          : { ...s, topics: [...(s.topics || []), { title: '', chapter: null, subtopics: [] }] }
      )
    );

  const startOver = () => {
    localStorage.removeItem(STORAGE_KEY);
    setExtracted(null);
    setSubjects([]);
    setReviewMode(false);
    setError('');
    setUploadedName('');
    setFormData({ text: '', subjectHint: '', syllabusType: 'manual' });
  };

  // Final syllabus server par save karo, plan banao, phir plan page par jao
  const saveAndContinue = async () => {
    if (!extracted) {
      setError('Please extract the syllabus first.');
      return;
    }

    // Khali naam wale topics hata do
    const cleaned = {
      ...extracted,
      subjects: (extracted.subjects || []).map((s) => ({
        ...s,
        topics: (s.topics || []).filter((t) => t.title && t.title.trim()),
      })),
    };
    setExtracted(cleaned);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ formData, extracted: cleaned, subjects }));

    setLoading(true);
    setLoadingText('Saving your syllabus and building your study plan...');
    setError('');
    try {
      // 1) Final syllabus server par save karo
      await axios.put('/api/study/syllabus', { subjects: cleaned.subjects }, { withCredentials: true });
      // 2) Plan banao
      await axios.post('/api/study/plan/generate', {}, { withCredentials: true });
      navigate('/plan');
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to generate the study plan. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const chapterLabel = (topic) => (topic.chapter != null ? `Ch ${topic.chapter}: ` : '');
  const textLength = formData.text.length;

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl mx-auto">
        <h2 className="text-2xl font-bold text-gray-900 px-6 py-4 border-b border-gray-200">
          Syllabus Upload & Analysis
        </h2>

        {error && (
          <p className="mx-6 mt-4 px-4 py-3 text-red-600 text-sm rounded border border-red-200">
            {error}
          </p>
        )}

        {loading && (
          <p className="mx-6 mt-4 px-4 py-3 text-indigo-700 text-sm rounded border border-indigo-200 bg-indigo-50">
            {loadingText || 'Working...'}
          </p>
        )}

        {/* INPUT FORM */}
        {!loading && !extracted && (
          <form onSubmit={extractSyllabus} className="p-6 space-y-5">
            {/* File upload */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Upload your syllabus
              </label>
              <label
                className={`flex flex-col items-center justify-center px-4 py-6 border-2 border-dashed rounded-xl text-center cursor-pointer transition ${
                  uploading
                    ? 'border-indigo-300 bg-indigo-50'
                    : 'border-indigo-200 hover:bg-indigo-50'
                }`}
              >
                <span className="text-indigo-600 font-medium">
                  {uploading ? 'Reading your file...' : 'Click to choose a file'}
                </span>
                <span className="text-xs text-gray-400 mt-1">
                  PDF, DOCX, TXT, MD or CSV, up to {MAX_FILE_MB} MB
                </span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md,.csv"
                  onChange={handleFileChange}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
              {uploadedName && (
                <p className="mt-2 text-sm text-green-700">✓ {uploadedName}</p>
              )}
              <p className="mt-1 text-xs text-gray-400">
                Scanned PDFs and photos are not supported, because they contain no text. Paste the
                text below instead.
              </p>
            </div>

            {/* Text box */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Syllabus text (review and edit before analysing)
              </label>
              <textarea
                name="text"
                value={formData.text}
                onChange={handleChange}
                rows="10"
                placeholder="Upload a file above, or paste your syllabus here. Example: Math: Chapter 1 - Linear Equations, Chapter 2 - Quadratic Equations..."
                className={`${inputClass} resize-y`}
              />
              <div className="mt-1 flex items-center justify-between text-xs">
                <span
                  className={textLength > AI_TEXT_LIMIT ? 'text-amber-600' : 'text-gray-400'}
                >
                  {textLength.toLocaleString()} characters
                  {textLength > AI_TEXT_LIMIT &&
                    ` (only the first ${AI_TEXT_LIMIT.toLocaleString()} will be analysed)`}
                </span>
                {textLength > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, text: '', syllabusType: 'manual' }));
                      setUploadedName('');
                    }}
                    className="text-gray-400 hover:text-gray-600 underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Subject Hint (optional)
              </label>
              <input
                type="text"
                name="subjectHint"
                value={formData.subjectHint}
                onChange={handleChange}
                placeholder="e.g., Mathematics, Physics, etc."
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={uploading}
              className="w-full py-2.5 px-4 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
              Extract Topics with AI
            </button>
          </form>
        )}

        {/* EXTRACTED VIEW */}
        {extracted && !reviewMode && (
          <div className="p-6">
            <h3 className="text-lg font-medium text-gray-600 mb-4">
              Extracted Syllabus Structure
            </h3>

            {(extracted.subjects || []).map((subject, sIdx) => (
              <div key={sIdx} className="border rounded-lg p-4 mb-4 bg-gray-50">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-gray-800">{subject.name}</h4>
                  <span className="text-sm text-gray-400">{subject.code || 'No code'}</span>
                </div>

                {(subject.topics || []).map((topic, tIdx) => (
                  <div key={tIdx} className="border-t border-gray-200 py-2 px-1">
                    <span className="font-medium text-gray-700">
                      {chapterLabel(topic)}
                      {topic.title}
                    </span>
                    <p className="text-xs text-gray-400">
                      {topic.subtopics && topic.subtopics.length
                        ? topic.subtopics.join(', ')
                        : 'No subtopics'}
                    </p>
                  </div>
                ))}
              </div>
            ))}

            <button
              type="button"
              onClick={() => setReviewMode(true)}
              disabled={loading}
              className="text-blue-600 hover:underline text-sm"
            >
              Review and Edit Topics
            </button>

            <div className="mt-6 pt-4 border-t border-gray-200 space-y-2">
              <button
                type="button"
                onClick={saveAndContinue}
                disabled={loading}
                className="w-full py-2.5 px-4 bg-green-600 text-white font-medium rounded-md hover:bg-green-700 transition-colors disabled:opacity-60"
              >
                {loading ? 'Working...' : 'Save Subjects & Continue to Study Plan'}
              </button>
              <button
                type="button"
                onClick={startOver}
                disabled={loading}
                className="w-full py-2 px-4 text-gray-600 text-sm rounded-md hover:bg-gray-100 transition-colors"
              >
                Start over with a new syllabus
              </button>
            </div>
          </div>
        )}

        {/* REVIEW / EDIT VIEW */}
        {extracted && reviewMode && (
          <div className="p-6">
            <h3 className="text-lg font-medium text-gray-600 mb-4">
              Review & Edit Syllabus Topics
            </h3>

            {(extracted.subjects || []).map((subject, sIdx) => (
              <div key={sIdx} className="border rounded-lg p-4 mb-4 bg-gray-50">
                <label className="block text-xs text-gray-500 mb-1">Subject name</label>
                <input
                  type="text"
                  value={subject.name || ''}
                  onChange={(e) => renameSubject(sIdx, e.target.value)}
                  placeholder="Subject name"
                  className={`${inputClass} mb-3`}
                />

                <p className="text-sm text-gray-500 mb-2">
                  Topics: {(subject.topics || []).length}
                </p>

                <div className="space-y-2">
                  {(subject.topics || []).map((topic, tIdx) => (
                    <div key={tIdx} className="flex items-center gap-2">
                      {topic.chapter != null && (
                        <span className="text-xs text-gray-400 w-12">Ch {topic.chapter}</span>
                      )}
                      <input
                        type="text"
                        value={topic.title || ''}
                        onChange={(e) => renameTopic(sIdx, tIdx, e.target.value)}
                        placeholder="Topic title"
                        className="flex-1 px-2 py-1 border border-gray-300 rounded-md"
                      />
                      <button
                        type="button"
                        onClick={() => removeTopic(sIdx, tIdx)}
                        className="text-red-500 text-sm"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => addTopic(sIdx)}
                  className="mt-3 text-blue-600 hover:underline text-sm"
                >
                  + Add topic
                </button>
              </div>
            ))}

            <div className="mt-6 pt-4 border-t border-gray-200 space-y-2">
              <button
                type="button"
                onClick={() => setReviewMode(false)}
                className="w-full py-2.5 px-4 border border-gray-300 text-gray-700 text-sm rounded-md hover:bg-gray-100 transition-colors"
              >
                Done Editing
              </button>
              <button
                type="button"
                onClick={saveAndContinue}
                disabled={loading}
                className="w-full py-2.5 px-4 bg-green-600 text-white font-medium rounded-md hover:bg-green-700 transition-colors disabled:opacity-60"
              >
                {loading ? 'Working...' : 'Save & Continue to Study Plan'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SyllabusPage;