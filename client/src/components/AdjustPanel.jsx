import { useState } from 'react';
import axios from 'axios';

const pad = (x) => String(x).padStart(2, '0');
const todayKey = () => {
  const n = new Date();
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
};

const isDone = (task) => task.completed || task.status === 'completed';

export const AdjustPanel = ({ plan, onUpdated }) => {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [simDate, setSimDate] = useState(''); // sirf demo ke liye
  const today = simDate || todayKey();

  // Beete dino ke adhoore tasks (practice test ko chhodkar)
  const missed = (plan?.dailyTasks || []).reduce(
    (sum, day) =>
      day.date < today
        ? sum + (day.tasks || []).filter((t) => !isDone(t) && t.taskType !== 'assessment').length
        : sum,
    0
  );

  const reschedule = async () => {
    setBusy(true);
    setError('');
    setResult('');
    try {
      const res = await axios.post(
        '/api/study/plan/adjust',
        simDate ? { today: simDate } : {},
        { withCredentials: true }
      );
      onUpdated(res.data.plan);
      setResult(res.data.summary?.message || 'Plan adjusted.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not adjust the plan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 print:hidden">
      {missed > 0 ? (
        <div className="px-4 py-3 rounded-lg border border-amber-200 bg-amber-50 text-sm text-amber-900 flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">
              You have {missed} missed task{missed > 1 ? 's' : ''} from earlier days
            </p>
            <p className="text-xs text-amber-700 mt-0.5">
              We can spread them over the coming days without overloading any day.
            </p>
          </div>
          <button
            onClick={reschedule}
            disabled={busy}
            className="shrink-0 px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 transition disabled:opacity-60"
          >
            {busy ? 'Adjusting...' : 'Reschedule missed tasks'}
          </button>
        </div>
      ) : (
        !result && (
          <div className="px-4 py-2 rounded-lg border border-green-200 bg-green-50 text-sm text-green-800">
            You are on track. No missed tasks.
          </div>
        )
      )}

      {result && (
        <div className="px-4 py-3 rounded-lg border border-green-200 bg-green-50 text-sm text-green-800">
          {result}
        </div>
      )}
      {error && (
        <div className="px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Demo: sirf development me dikhta hai */}
      {import.meta.env.DEV && (
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <span>Demo: pretend today is</span>
          <input
            type="date"
            value={simDate}
            onChange={(e) => {
              setSimDate(e.target.value);
              setResult('');
            }}
            className="px-2 py-1 border border-gray-200 rounded text-gray-600"
          />
          {simDate && (
            <button onClick={() => setSimDate('')} className="underline">
              reset
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default AdjustPanel;