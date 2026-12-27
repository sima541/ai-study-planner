import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext.jsx';
import { PlanStats } from '../components/PlanStats.jsx';
import { AdjustPanel } from '../components/AdjustPanel.jsx';
import { SuggestionsPanel } from '../components/SuggestionsPanel.jsx';
import { ProgressVsPlan } from '../components/ProgressVsPlan.jsx';
import { PendingList } from '../components/PendingList.jsx';
const isDone = (task) => task.completed || task.status === 'completed';

const pad = (x) => String(x).padStart(2, '0');
const todayKey = () => {
  const n = new Date();
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
};
const parseDate = (s) => new Date(`${s}T00:00:00`);
const prettyDate = (s) =>
  s
    ? parseDate(s).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
    : '';
const shortDate = (s) => {
  if (!s) return '';
  const d = parseDate(s);
  return `${d.getDate()}/${d.getMonth() + 1}`;
};

const typeStyle = {
  study: 'bg-teal-100 text-teal-700',
  revision: 'bg-amber-100 text-amber-700',
  practice: 'bg-violet-100 text-violet-700',
  assessment: 'bg-rose-100 text-rose-700',
};

const Card = ({ title, action, children, className = '' }) => (
  <section className={`rounded-2xl bg-white border border-slate-200 shadow-sm ${className}`}>
    {(title || action) && (
      <div className="flex items-center justify-between gap-3 px-5 pt-5">
        {title && <h3 className="text-lg font-bold text-slate-800">{title}</h3>}
        {action}
      </div>
    )}
    <div className="p-5">{children}</div>
  </section>
);

const TaskRow = ({ task, onToggle }) => {
  const done = isDone(task);
  return (
    <label
      className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition ${
        done
          ? 'bg-emerald-50 border-emerald-200'
          : 'bg-white border-slate-200 hover:border-teal-300'
      }`}
    >
      <input
        type="checkbox"
        checked={done}
        onChange={onToggle}
        className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
      />
      <div className="flex-1 min-w-0">
        <p
          className={`text-sm font-medium truncate ${
            done ? 'line-through text-slate-400' : 'text-slate-800'
          }`}
        >
          {task.title}
        </p>
        <p className="text-xs text-slate-400 truncate">
          {task.subject}
          {task.startTime ? ` · ${task.startTime}-${task.endTime}` : ''}
          {task.duration ? ` · ${task.duration} min` : ''}
          {task.rescheduledFrom ? ` · moved from ${shortDate(task.rescheduledFrom)}` : ''}
        </p>
      </div>
      <span
        className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${
          typeStyle[task.taskType] || typeStyle.study
        }`}
      >
        {task.taskType || 'study'}
      </span>
    </label>
  );
};

export const StudyPlanPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [view, setView] = useState('daily'); // 'daily' | 'weekly' | 'subject'
  const [message, setMessage] = useState('');
  const [open, setOpen] = useState({});
  const [showPast, setShowPast] = useState(false);

  const loadPlan = async () => {
    setLoading(true);
    setMessage('');
    try {
      const response = await axios.get('/api/study/plan', { withCredentials: true });
      setPlan(response.data.plan);
    } catch (err) {
      setPlan(null);
      // 404 ka matlab sirf itna hai ki plan abhi bana nahi
      if (err.response?.status !== 404) {
        setMessage(err.response?.data?.message || 'Could not load the study plan.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlan();
  }, []);

  const generatePlan = async () => {
    if (plan && !window.confirm('Regenerating will reset your progress. Continue?')) return;

    setGenerating(true);
    setMessage('');
    try {
      const response = await axios.post('/api/study/plan/generate', {}, { withCredentials: true });
      setPlan(response.data.plan);
      setView('daily');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to generate the study plan.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleTaskComplete = async (dayIdx, taskIdx) => {
    const task = plan.dailyTasks[dayIdx].tasks[taskIdx];
    const newValue = !isDone(task);

    const applyChange = (value) =>
      setPlan((prev) => ({
        ...prev,
        dailyTasks: prev.dailyTasks.map((day, d) =>
          d !== dayIdx
            ? day
            : {
                ...day,
                tasks: day.tasks.map((t, i) =>
                  i !== taskIdx ? t : { ...t, completed: value, status: value ? 'completed' : 'pending' }
                ),
              }
        ),
      }));

    // Pehle screen par turant badlo, phir server ko batao
    applyChange(newValue);

    if (!task._id) return;

    try {
      await axios.patch(
        `/api/study/plan/tasks/${task._id}`,
        { completed: newValue },
        { withCredentials: true }
      );
    } catch (err) {
      applyChange(!newValue); // fail hua to wapas purani state
      alert('Could not update the task. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-500">
          <div className="w-5 h-5 rounded-full border-2 border-teal-600 border-t-transparent animate-spin" />
          Loading your study plan...
        </div>
      </div>
    );
  }

  // Plan abhi bana nahi
  if (!plan) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-soft w-full max-w-lg p-10 text-center animate-fade-up">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-teal-600 to-cyan-600 flex items-center justify-center text-white text-2xl">
            ✦
          </div>
          <h2 className="mt-5 text-2xl font-extrabold text-slate-900">No study plan yet</h2>
          <p className="text-slate-500 mt-2 text-sm">
            Make sure your profile and syllabus are saved, then generate your plan.
          </p>

          {message && (
            <p className="mt-4 px-4 py-3 text-red-700 text-sm rounded-xl border border-red-200 bg-red-50">
              {message}
            </p>
          )}

          <button onClick={generatePlan} disabled={generating} className="btn-primary mt-6">
            {generating ? 'Generating your plan...' : 'Generate Study Plan'}
          </button>

          <div className="mt-3 flex gap-3">
            <button
              onClick={() => navigate('/profile')}
              className="flex-1 py-2.5 px-4 border border-slate-300 rounded-xl text-sm text-slate-700 hover:bg-slate-50"
            >
              Edit Profile
            </button>
            <button
              onClick={() => navigate('/syllabus')}
              className="flex-1 py-2.5 px-4 border border-slate-300 rounded-xl text-sm text-slate-700 hover:bg-slate-50"
            >
              Upload Syllabus
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- data ---------- */

  const today = todayKey();
  const dailyTasks = plan.dailyTasks || [];
  const indexedDays = dailyTasks.map((d, idx) => ({ ...d, idx }));

  const totalCount = dailyTasks.reduce((sum, d) => sum + (d.tasks || []).length, 0);
  const completedCount = dailyTasks.reduce(
    (sum, d) => sum + (d.tasks || []).filter(isDone).length,
    0
  );
  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const todayDay = indexedDays.find((d) => d.date === today);
  const nextDay = indexedDays.find((d) => d.date > today && (d.tasks || []).some((t) => !isDone(t)));

  const upcomingDays = indexedDays.filter((d) => d.date >= today);
  const pastCount = indexedDays.length - upcomingDays.length;
  const visibleDays = showPast ? indexedDays : upcomingDays;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const isOpen = (d) => (d.date in open ? open[d.date] : d.date === today);
  const toggleOpen = (d) => setOpen((prev) => ({ ...prev, [d.date]: !isOpen(d) }));

  const tabClass = (name) =>
    `px-4 py-1.5 rounded-lg text-sm font-medium transition ${
      view === name ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
    }`;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6 stagger">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-teal-700 via-teal-600 to-cyan-600 p-6 sm:p-8 text-white shadow-soft animate-fade-up">
        <div className="absolute -top-16 -right-10 w-64 h-64 rounded-full bg-white/10" />
        <div className="absolute -bottom-24 right-40 w-64 h-64 rounded-full bg-white/10" />

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-teal-100 text-sm">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
            <h1 className="mt-1 text-3xl font-extrabold">
              {greeting}, {user?.username || 'there'}!
            </h1>
            {plan.overallGoal && (
              <p className="mt-2 text-sm text-teal-50/90 leading-relaxed">{plan.overallGoal}</p>
            )}
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 text-sm rounded-lg bg-white/15 hover:bg-white/25 transition"
            >
              Print
            </button>
            <button
              onClick={generatePlan}
              disabled={generating}
              className="px-3 py-1.5 text-sm rounded-lg bg-white/15 hover:bg-white/25 transition disabled:opacity-60"
            >
              {generating ? 'Working...' : 'Regenerate'}
            </button>
          </div>
        </div>

        <div className="relative mt-6">
          <div className="flex items-center justify-between text-sm text-teal-50">
            <span>
              {completedCount} of {totalCount} tasks done
            </span>
            <span className="font-semibold">{progress}%</span>
          </div>
          <div className="mt-2 h-2.5 bg-white/25 rounded-full overflow-hidden">
            <div
              className="h-full bg-white rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      <PlanStats plan={plan} />
      <ProgressVsPlan plan={plan} />

      {message && (
        <p className="px-4 py-3 text-red-700 text-sm rounded-xl border border-red-200 bg-red-50">
          {message}
        </p>
      )}

      {(plan.warnings || []).length > 0 && (
        <div className="px-5 py-4 rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 text-sm space-y-1">
          <p className="font-semibold">Heads up</p>
          {plan.warnings.map((w, i) => (
            <p key={i}>• {w}</p>
          ))}
        </div>
      )}

      {/* Main grid */}
      <div className="grid gap-6 lg:grid-cols-3 items-start">
        {/* LEFT */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today */}
          <Card
            title="Today's tasks"
            action={
              todayDay && (
                <span className="text-xs text-slate-400">
                  {(todayDay.tasks || []).filter(isDone).length}/{(todayDay.tasks || []).length} done
                </span>
              )
            }
          >
            {todayDay && (todayDay.tasks || []).length > 0 ? (
              <div className="space-y-2">
                {todayDay.tasks.map((task, taskIdx) => (
                  <TaskRow
                    key={task._id || taskIdx}
                    task={task}
                    onToggle={() => toggleTaskComplete(todayDay.idx, taskIdx)}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-6">
                <p className="text-slate-700 font-medium">Nothing planned for today</p>
                <p className="text-sm text-slate-400 mt-1">
                  {nextDay
                    ? `Your next study day is ${prettyDate(nextDay.date)}.`
                    : 'You have finished everything that was planned.'}
                </p>
              </div>
            )}
          </Card>

          {/* Full plan */}
          <Card
            title="Full plan"
            action={
              <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1 print:hidden">
                <button onClick={() => setView('daily')} className={tabClass('daily')}>
                  Daily
                </button>
                 <button onClick={() => setView('pending')} className={tabClass('pending')}>
                  Pending
                </button>
                <button onClick={() => setView('weekly')} className={tabClass('weekly')}>
                  Weekly
                </button>
                <button onClick={() => setView('subject')} className={tabClass('subject')}>
                  By subject
                </button>
              </div>
            }
          >            {/* PENDING */}
            {view === 'pending' && <PendingList plan={plan} onToggle={toggleTaskComplete} />}
            {/* DAILY */}
            {view === 'daily' && (
              <div className="space-y-3">
                {pastCount > 0 && (
                  <button
                    onClick={() => setShowPast((s) => !s)}
                    className="text-xs link-text print:hidden"
                  >
                    {showPast ? 'Hide past days' : `Show ${pastCount} past day(s)`}
                  </button>
                )}

                {visibleDays.length === 0 && (
                  <p className="text-sm text-slate-400">No upcoming days in the plan.</p>
                )}

                {visibleDays.map((day) => {
                  const tasks = day.tasks || [];
                  const doneCount = tasks.filter(isDone).length;
                  const missed = day.date < today && doneCount < tasks.length;
                  const isToday = day.date === today;

                  return (
                    <div
                      key={day.date}
                      className={`rounded-xl border ${
                        isToday
                          ? 'border-teal-300 bg-teal-50/40'
                          : missed
                          ? 'border-amber-200 bg-amber-50/40'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleOpen(day)}
                        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-800">{prettyDate(day.date)}</span>
                          {isToday && (
                            <span className="text-xs bg-teal-600 text-white px-2 py-0.5 rounded-full">
                              Today
                            </span>
                          )}
                          {missed && (
                            <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                              {tasks.length - doneCount} missed
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-400 shrink-0">
                          <span>
                            {doneCount}/{tasks.length} done · {day.totalEstimatedHours}h
                          </span>
                          <span className="text-slate-300">{isOpen(day) ? '▲' : '▼'}</span>
                        </div>
                      </button>

                      {isOpen(day) && (
                        <div className="px-4 pb-4 space-y-2">
                          {tasks.map((task, taskIdx) => (
                            <TaskRow
                              key={task._id || taskIdx}
                              task={task}
                              onToggle={() => toggleTaskComplete(day.idx, taskIdx)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* WEEKLY */}
            {view === 'weekly' && (
              <div className="space-y-4">
                {(plan.weeklySchedule || []).length === 0 && (
                  <p className="text-sm text-slate-400">No weekly schedule available.</p>
                )}
                {(plan.weeklySchedule || []).map((week) => {
                  const current = week.startDate <= today && today <= week.endDate;
                  return (
                    <div
                      key={week.week}
                      className={`rounded-xl border p-4 ${
                        current ? 'border-teal-300 bg-teal-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800">Week {week.week}</span>
                          <span className="text-sm text-slate-400">
                            {shortDate(week.startDate)} - {shortDate(week.endDate)}
                          </span>
                          {current && (
                            <span className="text-xs bg-teal-600 text-white px-2 py-0.5 rounded-full">
                              This week
                            </span>
                          )}
                        </div>
                        {week.totalEstimatedHours != null && (
                          <span className="text-xs text-slate-400">{week.totalEstimatedHours}h planned</span>
                        )}
                      </div>

                      <div className="space-y-3">
                        {(week.subjects || []).map((subject) => (
                          <div key={subject.subjectName}>
                            <p className="text-sm font-semibold text-teal-700 mb-1.5">
                              {subject.subjectName}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {(subject.topics || []).map((topic) => (
                                <span
                                  key={topic.title}
                                  className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600"
                                >
                                  {topic.title}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* SUBJECT */}
            {view === 'subject' && (
              <div className="space-y-4">
                {(plan.subjectGoals || []).length === 0 && (
                  <p className="text-sm text-slate-400">No subject goals available.</p>
                )}
                {(plan.subjectGoals || []).map((goal) => (
                  <div key={goal.subjectName} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-slate-800">{goal.subjectName}</span>
                      <span className="text-sm font-semibold text-teal-700">
                        {goal.progressPercentage || 0}%
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-teal-600 to-cyan-500 rounded-full transition-all duration-500"
                        style={{ width: `${goal.progressPercentage || 0}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-500 mt-2">
                      {goal.completedTopics || 0} of {goal.targetTopics || 0} topics completed
                      {goal.targetCompletionDate
                        ? ` · target ${shortDate(goal.targetCompletionDate)}`
                        : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT */}
        <aside className="space-y-6 lg:sticky lg:top-24 print:hidden">
          <AdjustPanel plan={plan} onUpdated={setPlan} />
          <SuggestionsPanel />
        </aside>
      </div>
    </div>
  );
};

export default StudyPlanPage;