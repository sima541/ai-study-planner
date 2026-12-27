import { useState } from 'react';

const LIMIT = 12;

const pad = (n) => String(n).padStart(2, '0');
const todayKey = () => {
  const n = new Date();
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
};
const isDone = (t) => t.completed || t.status === 'completed';
const prettyDate = (s, today) =>
  s === today
    ? 'Today'
    : new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });

const typeStyle = {
  study: 'bg-teal-100 text-teal-700',
  revision: 'bg-amber-100 text-amber-700',
  practice: 'bg-violet-100 text-violet-700',
  assessment: 'bg-rose-100 text-rose-700',
};

const Row = ({ item, today, onToggle }) => (
  <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 cursor-pointer hover:border-teal-300 transition">
    <input
      type="checkbox"
      checked={false}
      onChange={() => onToggle(item.dayIdx, item.taskIdx)}
      className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
    />
    <div className="flex-1 min-w-0">
      <p className="text-sm font-medium text-slate-800 truncate">{item.task.title}</p>
      <p className="text-xs text-slate-400 truncate">
        {prettyDate(item.date, today)}
        {item.task.subject ? ` · ${item.task.subject}` : ''}
        {item.task.duration ? ` · ${item.task.duration} min` : ''}
      </p>
    </div>
    <span
      className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${
        typeStyle[item.task.taskType] || typeStyle.study
      }`}
    >
      {item.task.taskType || 'study'}
    </span>
  </label>
);

export const PendingList = ({ plan, onToggle }) => {
  const [showAll, setShowAll] = useState(false);
  const today = todayKey();

  const overdue = [];
  const upcoming = [];

  (plan?.dailyTasks || []).forEach((day, dayIdx) => {
    (day.tasks || []).forEach((task, taskIdx) => {
      if (isDone(task)) return;
      const item = { task, date: day.date, dayIdx, taskIdx };
      if (day.date < today) overdue.push(item);
      else upcoming.push(item);
    });
  });

  const upcomingShown = showAll ? upcoming : upcoming.slice(0, LIMIT);

  if (overdue.length === 0 && upcoming.length === 0) {
    return (
      <div className="text-center py-6">
        <p className="text-slate-700 font-medium">No pending tasks</p>
        <p className="text-sm text-slate-400 mt-1">You have completed everything in your plan.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {overdue.length > 0 && (
        <div>
          <p className="text-sm font-semibold text-amber-700 mb-2">
            Overdue ({overdue.length})
          </p>
          <div className="space-y-2">
            {overdue.map((item) => (
              <Row
                key={`${item.dayIdx}-${item.taskIdx}`}
                item={item}
                today={today}
                onToggle={onToggle}
              />
            ))}
          </div>
        </div>
      )}

      {upcoming.length > 0 && (
        <div>
          <p className="text-sm font-semibold text-slate-700 mb-2">
            Today and upcoming ({upcoming.length})
          </p>
          <div className="space-y-2">
            {upcomingShown.map((item) => (
              <Row
                key={`${item.dayIdx}-${item.taskIdx}`}
                item={item}
                today={today}
                onToggle={onToggle}
              />
            ))}
          </div>
          {upcoming.length > LIMIT && (
            <button
              type="button"
              onClick={() => setShowAll((s) => !s)}
              className="mt-3 text-xs link-text"
            >
              {showAll ? 'Show fewer' : `Show all ${upcoming.length}`}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default PendingList;