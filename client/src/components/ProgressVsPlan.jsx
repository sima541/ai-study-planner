const pad = (n) => String(n).padStart(2, '0');
const todayKey = () => {
  const n = new Date();
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
};
const isDone = (t) => t.completed || t.status === 'completed';

const tones = {
  green: 'bg-emerald-100 text-emerald-800',
  amber: 'bg-amber-100 text-amber-800',
  slate: 'bg-slate-100 text-slate-600',
};

export const ProgressVsPlan = ({ plan }) => {
  const days = plan?.dailyTasks || [];
  const today = todayKey();

  let total = 0;
  let done = 0;
  let expected = 0; // jo tasks aaj se pehle ke dino me plan the

  days.forEach((d) =>
    (d.tasks || []).forEach((t) => {
      total += 1;
      if (isDone(t)) done += 1;
      if (d.date < today) expected += 1;
    })
  );

  if (total === 0) return null;

  const expectedPct = Math.round((expected / total) * 100);
  const donePct = Math.round((done / total) * 100);
  const diff = done - expected;

  let status;
  if (expected === 0) {
    status = { label: 'Plan just started', tone: 'slate', hint: '' };
  } else if (diff > 0) {
    status = { label: `Ahead by ${diff} task${diff > 1 ? 's' : ''}`, tone: 'green', hint: '' };
  } else if (diff === 0) {
    status = { label: 'On track', tone: 'green', hint: '' };
  } else {
    const behind = -diff;
    status = {
      label: `Behind by ${behind} task${behind > 1 ? 's' : ''}`,
      tone: 'amber',
      hint: "Tip: use 'Reschedule missed tasks' on the right to spread the pending work over the coming days.",
    };
  }

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-slate-800">Progress vs plan</h3>
        <span className={`text-xs font-semibold px-3 py-1 rounded-full ${tones[status.tone]}`}>
          {status.label}
        </span>
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>Planned before today</span>
            <span>
              {expected} of {total} tasks ({expectedPct}%)
            </span>
          </div>
          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-slate-400 rounded-full transition-all duration-500"
              style={{ width: `${expectedPct}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>Actually done</span>
            <span>
              {done} of {total} tasks ({donePct}%)
            </span>
          </div>
          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-teal-600 to-cyan-500 rounded-full transition-all duration-500"
              style={{ width: `${donePct}%` }}
            />
          </div>
        </div>
      </div>

      {status.hint && <p className="mt-3 text-xs text-slate-500">{status.hint}</p>}
    </div>
  );
};

export default ProgressVsPlan;