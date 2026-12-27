import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const TOTAL_STEPS = 5;

const STEP_LABELS = ['Academic', 'Schedule', 'Subjects', 'Exams', 'Goals'];

const CHALLENGES = [
  { value: 'procrastination', label: 'Procrastination' },
  { value: 'difficulty_concept', label: 'Difficulty with concepts' },
  { value: 'time_management', label: 'Time management' },
  { value: 'information_overload', label: 'Information overload' },
  { value: 'test_anxiety', label: 'Test anxiety' },
  { value: 'distractions', label: 'Distractions' },
];
const inputClass =
  'w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-white text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition';

const cardClass = 'border border-gray-200 rounded-xl p-4 bg-white shadow-sm';

const addButtonClass =
  'border-2 border-dashed border-indigo-200 rounded-xl p-3 text-indigo-600 font-medium hover:bg-indigo-50 transition cursor-pointer';

const sectionTitleClass = 'text-xl font-semibold text-gray-800';

export const ProfilePage = () => {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [examDateWarning, setExamDateWarning] = useState('');
  const [formData, setFormData] = useState({
    academicLevel: 'high_school',
    course: '',
    year: null,
    subjects: [],
    dailySchedule: {
      wakeUp: '07:00',
      sleep: '23:00',
      classes: [],
    },
    availableStudyHours: 5,
    preferredStudyTiming: 'any',
    preferredSessionDuration: 45,
    learningPreferences: {
      style: 'visual',
      environment: '',
    },
    selfReportedChallenges: [],
    examDates: [],
    academicTargets: '',
  });
  const navigate = useNavigate();

  // Restore saved draft
  // Server se saved profile lao (edit karne ke liye)
  useEffect(() => {
    const load = async () => {
      try {
        const res = await axios.get('/api/study/student-profile', { withCredentials: true });
        const p = res.data.profile;
        setFormData((prev) => ({
          ...prev,
          academicLevel: p.academicLevel || prev.academicLevel,
          course: p.course || '',
          year: p.year ?? null,
          subjects: (p.subjects || []).map((s) => ({ name: s.name || '', code: s.code || '' })),
          dailySchedule: {
            wakeUp: p.dailySchedule?.wakeUp || prev.dailySchedule.wakeUp,
            sleep: p.dailySchedule?.sleep || prev.dailySchedule.sleep,
            classes: (p.dailySchedule?.classes || []).map((c) => ({
              name: c.name || '',
              startTime: c.startTime || '',
              endTime: c.endTime || '',
              days: c.days && c.days.length ? c.days : ['monday'],
            })),
          },
          availableStudyHours: p.availableStudyHours ?? prev.availableStudyHours,
          preferredStudyTiming: p.preferredStudyTiming || prev.preferredStudyTiming,
          preferredSessionDuration: p.preferredSessionDuration ?? prev.preferredSessionDuration,
          learningPreferences: {
            style: p.learningPreferences?.style || 'visual',
            environment: p.learningPreferences?.environment || '',
          },
          selfReportedChallenges: p.selfReportedChallenges || [],
          examDates: (p.examDates || []).map((e) => ({
            subject: e.subject || '',
            date: e.date ? String(e.date).slice(0, 10) : '',
            priority: e.priority || 3,
          })),
          academicTargets: p.academicTargets || '',
        }));
        setIsEditing(true);
      } catch {
        // Profile abhi bana nahi (naya user), form khali rahega
      }
    };
    load();
  }, []);
  /* ---------- generic helpers ---------- */

  const setField = (field, value) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  const setLearningPref = (field, value) =>
    setFormData((prev) => ({
      ...prev,
      learningPreferences: { ...prev.learningPreferences, [field]: value },
    }));

  /* ---------- classes (step 2) ---------- */

  const addClass = () =>
    setFormData((prev) => ({
      ...prev,
      dailySchedule: {
        ...prev.dailySchedule,
        classes: [
          ...prev.dailySchedule.classes,
          { name: '', startTime: '', endTime: '', days: ['monday'] },
        ],
      },
    }));

  const updateClass = (index, changes) =>
    setFormData((prev) => ({
      ...prev,
      dailySchedule: {
        ...prev.dailySchedule,
        classes: prev.dailySchedule.classes.map((c, i) =>
          i === index ? { ...c, ...changes } : c
        ),
      },
    }));

  const removeClass = (index) =>
    setFormData((prev) => ({
      ...prev,
      dailySchedule: {
        ...prev.dailySchedule,
        classes: prev.dailySchedule.classes.filter((_, i) => i !== index),
      },
    }));

  /* ---------- subjects (step 3) ---------- */

  const addSubject = () =>
    setFormData((prev) => ({
      ...prev,
      subjects: [...prev.subjects, { name: '', code: '' }],
    }));

  const updateSubject = (index, changes) =>
    setFormData((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s, i) => (i === index ? { ...s, ...changes } : s)),
    }));

  const removeSubject = (index) =>
    setFormData((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((_, i) => i !== index),
    }));

  /* ---------- exam dates (step 4) ---------- */

  const addExamDate = () =>
    setFormData((prev) => ({
      ...prev,
      examDates: [...prev.examDates, { subject: '', date: '', priority: 3 }],
    }));

  const updateExamDate = (index, changes) =>
    setFormData((prev) => ({
      ...prev,
      examDates: prev.examDates.map((e, i) => (i === index ? { ...e, ...changes } : e)),
    }));

  const removeExamDate = (index) =>
    setFormData((prev) => ({
      ...prev,
      examDates: prev.examDates.filter((_, i) => i !== index),
    }));

  /* ---------- challenges (step 5) ---------- */

  const toggleChallenge = (value) =>
    setFormData((prev) => ({
      ...prev,
      selfReportedChallenges: prev.selfReportedChallenges.includes(value)
        ? prev.selfReportedChallenges.filter((c) => c !== value)
        : [...prev.selfReportedChallenges, value],
    }));

  /* ---------- navigation / submit ---------- */

  const checkExamDates = () => {
    const validDates = formData.examDates
      .filter((e) => e.date)
      .map((e) => new Date(e.date));

    if (validDates.length === 0) {
      setExamDateWarning('');
      return;
    }

    const nearest = new Date(Math.min(...validDates));
    const daysUntilExam = (nearest - new Date()) / (1000 * 60 * 60 * 24);

    if (daysUntilExam < 7) {
      setExamDateWarning(
        'Your nearest exam is less than 7 days away. Please make sure you have enough available study hours.'
      );
    } else {
      setExamDateWarning('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Save draft after every step
    localStorage.setItem('study-planner-profile', JSON.stringify(formData));

    if (step === 4) checkExamDates();

    if (step < TOTAL_STEPS) {
      setStep(step + 1);
      return;
    }

    // Final step: send to server
    setSaving(true);
    try {
      const cleanedData = {
        ...formData,
        subjects: formData.subjects.filter((s) => s.name && s.name.trim()),
        examDates: formData.examDates.filter((e) => e.date),
      };

      await axios.put('/api/study/student-profile', cleanedData, {
        withCredentials: true,
      });
      navigate(isEditing ? '/plan' : '/syllabus');
    } catch (err) {
      const status = err.response?.status;
      const message =
        err.response?.data?.message || 'Failed to save profile. Please try again.';
      alert(status ? `${message} (error ${status})` : message);
    } finally {
      setSaving(false);
    }
  };

  const goBack = () => setStep((s) => Math.max(1, s - 1));

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-blue-100 py-10 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl mx-auto overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-blue-600 px-8 py-6 text-white">
          <h2 className="text-2xl font-bold">Study Profile</h2>
          <p className="text-sm text-indigo-100 mt-1">
            Step {step} of {TOTAL_STEPS} · {STEP_LABELS[step - 1]}
          </p>
          <div className="mt-4 h-1.5 bg-white/30 rounded-full overflow-hidden">
            <div
              className="h-full bg-white rounded-full transition-all duration-300"
              style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
            />
          </div>
        </div>

        {examDateWarning && (
          <p className="mx-8 mt-6 px-4 py-3 text-yellow-800 bg-yellow-50 text-sm rounded-lg border border-yellow-200">
            {examDateWarning}
          </p>
        )}

        <form onSubmit={handleSubmit} className="p-8">
          <div className="space-y-6">
            {/* Step indicator */}
            <div className="flex items-start justify-between">
              {STEP_LABELS.map((label, i) => {
                const num = i + 1;
                const active = num === step;
                const done = num < step;
                return (
                  <div key={label} className="flex flex-col items-center flex-1">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold transition ${
                        done
                          ? 'bg-green-500 text-white'
                          : active
                          ? 'bg-indigo-600 text-white ring-4 ring-indigo-100'
                          : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      {done ? '✓' : num}
                    </div>
                    <span
                      className={`mt-1 text-xs ${
                        active ? 'text-indigo-600 font-medium' : 'text-gray-400'
                      }`}
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* STEP 1 */}
            {step === 1 && (
              <div className="space-y-5">
                <h3 className={sectionTitleClass}>Academic Information</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Academic Level
                    </label>
                    <select
                      value={formData.academicLevel}
                      onChange={(e) => setField('academicLevel', e.target.value)}
                      className={inputClass}
                    >
                      <option value="high_school">High School</option>
                      <option value="undergraduate">Undergraduate</option>
                      <option value="graduate">Graduate</option>
                      <option value="professional">Professional</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Course
                    </label>
                    <input
                      type="text"
                      value={formData.course}
                      onChange={(e) => setField('course', e.target.value)}
                      placeholder="e.g., Computer Science"
                      required
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Current Year/Semester
                    </label>
                    <input
                      type="number"
                      value={formData.year || ''}
                      onChange={(e) =>
                        setField('year', e.target.value ? parseInt(e.target.value, 10) : null)
                      }
                      min="1"
                      max="6"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Daily Study Hours
                    </label>
                    <input
                      type="number"
                      value={formData.availableStudyHours || ''}
                      onChange={(e) =>
                        setField('availableStudyHours', parseInt(e.target.value, 10) || 5)
                      }
                      min="1"
                      max="24"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Preferred Study Timing
                    </label>
                    <select
                      value={formData.preferredStudyTiming}
                      onChange={(e) => setField('preferredStudyTiming', e.target.value)}
                      className={inputClass}
                    >
                      <option value="morning">Morning</option>
                      <option value="afternoon">Afternoon</option>
                      <option value="evening">Evening</option>
                      <option value="any">Any</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Session Duration (min)
                    </label>
                    <input
                      type="number"
                      value={formData.preferredSessionDuration || ''}
                      onChange={(e) =>
                        setField('preferredSessionDuration', parseInt(e.target.value, 10) || 45)
                      }
                      min="10"
                      max="180"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2 */}
            {step === 2 && (
              <div>
                <h3 className={`${sectionTitleClass} mb-1`}>Daily Class Schedule</h3>
                <p className="text-sm text-gray-500 mb-4">
                  Add your regular classes so we can account for available study time
                </p>

                <div className="grid grid-cols-2 gap-4">
                  {formData.dailySchedule.classes.map((cls, idx) => (
                    <div key={idx} className={cardClass}>
                      <div className="flex items-center gap-2 mb-3">
                        <input
                          type="text"
                          value={cls.name || ''}
                          onChange={(e) => updateClass(idx, { name: e.target.value })}
                          placeholder="Class name"
                          className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() => removeClass(idx)}
                          className="text-red-400 hover:text-red-600 text-sm"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="time"
                          value={cls.startTime || ''}
                          onChange={(e) => updateClass(idx, { startTime: e.target.value })}
                          className="w-full px-2 py-1.5 border border-gray-300 rounded-lg"
                        />
                        <input
                          type="time"
                          value={cls.endTime || ''}
                          onChange={(e) => updateClass(idx, { endTime: e.target.value })}
                          className="w-full px-2 py-1.5 border border-gray-300 rounded-lg"
                        />
                        <select
                          value={cls.days?.[0] || 'monday'}
                          onChange={(e) => updateClass(idx, { days: [e.target.value] })}
                          className="px-2 py-1.5 border border-gray-300 rounded-lg"
                        >
                          <option value="monday">Mon</option>
                          <option value="tuesday">Tue</option>
                          <option value="wednesday">Wed</option>
                          <option value="thursday">Thu</option>
                          <option value="friday">Fri</option>
                          <option value="saturday">Sat</option>
                        </select>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addClass}
                    className={`col-span-2 ${addButtonClass}`}
                  >
                    + Add Another Class
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3 */}
            {step === 3 && (
              <div>
                <h3 className={`${sectionTitleClass} mb-1`}>Your Subjects</h3>
                <p className="text-sm text-gray-500 mb-4">Enter the subjects you're studying</p>

                <div className="grid grid-cols-1 gap-4">
                  {formData.subjects.map((sub, idx) => (
                    <div key={idx} className={cardClass}>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <input
                          type="text"
                          value={sub.name || ''}
                          onChange={(e) => updateSubject(idx, { name: e.target.value })}
                          placeholder="Subject name"
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() => removeSubject(idx)}
                          className="text-red-400 hover:text-red-600 text-sm"
                        >
                          ✕
                        </button>
                      </div>
                      <input
                        type="text"
                        value={sub.code || ''}
                        onChange={(e) => updateSubject(idx, { code: e.target.value })}
                        placeholder="Subject code (optional)"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  ))}
                  <button type="button" onClick={addSubject} className={addButtonClass}>
                    + Add Another Subject
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4 */}
            {step === 4 && (
              <div>
                <h3 className={`${sectionTitleClass} mb-1`}>Exam Dates</h3>
                <p className="text-sm text-gray-500 mb-4">
                  Enter exam dates for priority scheduling
                </p>

                <div className="grid grid-cols-1 gap-4">
                  {formData.examDates.map((ed, idx) => (
                    <div key={idx} className={`${cardClass} space-y-2`}>
                      <input
                        type="text"
                        value={ed.subject || ''}
                        onChange={(e) => updateExamDate(idx, { subject: e.target.value })}
                        placeholder="Subject"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <input
                        type="date"
                        value={ed.date || ''}
                        onChange={(e) => updateExamDate(idx, { date: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <div className="flex items-center gap-3">
                        <select
                          value={ed.priority || 3}
                          onChange={(e) =>
                            updateExamDate(idx, { priority: parseInt(e.target.value, 10) })
                          }
                          className="px-3 py-2 border border-gray-300 rounded-lg"
                        >
                          <option value="1">Low</option>
                          <option value="2">Medium</option>
                          <option value="3">High</option>
                          <option value="4">Very High</option>
                          <option value="5">Critical</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => removeExamDate(idx)}
                          className="text-red-400 hover:text-red-600 text-sm"
                        >
                          ✕ Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  <button type="button" onClick={addExamDate} className={addButtonClass}>
                    + Add Another Exam Date
                  </button>
                </div>
              </div>
            )}

            {/* STEP 5 */}
            {step === 5 && (
              <div className="space-y-5">
                <h3 className={sectionTitleClass}>Learning Preferences</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Learning Style
                    </label>
                    <select
                      value={formData.learningPreferences.style || 'visual'}
                      onChange={(e) => setLearningPref('style', e.target.value)}
                      className={inputClass}
                    >
                      <option value="visual">Visual</option>
                      <option value="auditory">Auditory</option>
                      <option value="reading_writing">Reading/Writing</option>
                      <option value="kinesthetic">Kinesthetic</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Study Environment
                    </label>
                    <input
                      type="text"
                      value={formData.learningPreferences.environment || ''}
                      onChange={(e) => setLearningPref('environment', e.target.value)}
                      placeholder="e.g., Library, quiet room"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Self-Reported Challenges
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {CHALLENGES.map((c) => {
                      const selected = formData.selfReportedChallenges.includes(c.value);
                      return (
                        <button
                          type="button"
                          key={c.value}
                          onClick={() => toggleChallenge(c.value)}
                          className={`px-3 py-1.5 border rounded-full text-sm cursor-pointer transition ${
                            selected
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'border-gray-300 text-gray-600 hover:bg-indigo-50'
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Academic Targets / Goals
                  </label>
                  <textarea
                    value={formData.academicTargets || ''}
                    onChange={(e) => setField('academicTargets', e.target.value)}
                    rows="3"
                    placeholder="e.g., Score A in Math, pass all finals, etc."
                    className={`${inputClass} resize-y`}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Buttons */}
          <div className="flex justify-between pt-8 mt-8 border-t border-gray-100">
            <button
              type="button"
              onClick={goBack}
              disabled={step === 1}
              className={`px-6 py-2.5 rounded-lg font-medium border transition ${
                step === 1
                  ? 'border-gray-200 text-gray-300 cursor-not-allowed'
                  : 'border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              Back
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-8 py-2.5 rounded-lg font-medium text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 shadow-md transition disabled:opacity-60"
            >
              {step === TOTAL_STEPS
                ? saving
                  ? 'Saving...'
                  : 'Finish & Continue'
                : `Next: Step ${step + 1}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProfilePage;