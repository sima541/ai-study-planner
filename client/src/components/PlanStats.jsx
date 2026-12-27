const pad = (n) => String(n).padStart(2, '0');
const todayKey = () => {
  const n = new Date();
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
};
const parseDate = (s) => new Date(`${s}T00:00:00`);
const isDone = (t) => t.completed || t.status === 'completed';

const Ring = ({ percent }) => {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" className="shrink-0">
      <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" className="stroke-slate-200" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        strokeWidth="7"
        strokeLinecap="round"
        className="stroke-teal-600 transition-all duration-500"
        strokeDasharray={c}
        strokeDashoffset={c - (percent / 100) * c}
        transform="rotate(-90 32 32)"
      />
      <text x="32" y="36" textAnchor="middle" className="fill-slate-800 font-bold" fontSize="13">
        {percent}%
      </text>
    </svg>
  );
};

const StatCard = ({ label, children }) => (
  <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
    <p className="text-xs font-medium uppercase tracking-wide text-slate-400 mb-2">{label}</p>
    {children}
  </div>
);

export const PlanStats = ({ plan }) => {
  const days = plan?.dailyTasks || [];
  const today = todayKey();

  const todayTasks = days.find((d) => d.date === today)?.tasks || [];
  const todayDone = todayTasks.filter(isDone).length;
  const todayPercent = todayTasks.length ? Math.round((todayDone / todayTasks.length) * 100) : 0;

  let total = 0;
  let done = 0;
  days.forEach((d) =>
    (d.tasks || []).forEach((t) => {
      total += 1;
      if (isDone(t)) done += 1;
    })
  );

  // Agla adhoora task (aaj ya uske baad)
  let next = null;
  for (const d of days) {
    if (d.date < today) continue;
    const t = (d.tasks || []).find((x) => !isDone(x));
    if (t) {
      next = { task: t, date: d.date };
      break;
    }
  }
  const nextWhen = next
    ? next.date === today
      ? 'Today'
      : `${parseDate(next.date).getDate()}/${parseDate(next.date).getMonth() + 1}`
    : '';

  const lastDate = days.length ? days[days.length - 1].date : null;
  const daysLeft = lastDate
    ? Math.max(0, Math.round((parseDate(lastDate) - parseDate(today)) / 86400000))
    : 0;

  return (
     <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 stagger">
      <StatCard label="Today">
        <div className="flex items-center gap-3">
          <Ring percent={todayPercent} />
          <p className="text-sm text-slate-600">
            {todayTasks.length ? (
              <>
                <span className="font-semibold text-slate-800">
                  {todayDone}/{todayTasks.length}
                </span>{' '}
                tasks done
              </>
            ) : (
              'No tasks today'
            )}
          </p>
        </div>
      </StatCard>

      <StatCard label="Up next">
        {next ? (
          <>
            <p className="font-semibold text-slate-800 leading-snug line-clamp-2">
              {next.task.title}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {nextWhen}
              {next.task.startTime ? ` · ${next.task.startTime}` : ''}
              {next.task.duration ? ` · ${next.task.duration} min` : ''}
            </p>
          </>
        ) : (
          <p className="text-sm text-slate-500">All caught up!</p>
        )}
      </StatCard>

      <StatCard label="Completed">
        <p className="text-3xl font-extrabold text-slate-800">
          {done}
          <span className="text-base font-medium text-slate-400"> / {total}</span>
        </p>
        <p className="text-xs text-slate-500 mt-1">tasks done overall</p>
      </StatCard>

      <StatCard label="Days left">
        <p className="text-3xl font-extrabold text-slate-800">{daysLeft}</p>
        <p className="text-xs text-slate-500 mt-1">
          {lastDate ? `until the last planned day` : 'no plan yet'}
        </p>
      </StatCard>
    </div>
  );
};

export default PlanStats;