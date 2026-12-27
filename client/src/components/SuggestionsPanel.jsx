import { useState } from 'react';
import axios from 'axios';

export const SuggestionsPanel = () => {
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const loadSuggestions = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await axios.post('/api/study/suggestions', {}, { withCredentials: true });
      setData(res.data.suggestions);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not get suggestions. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const warnings = data?.warningFlags || [];
  const tips = data?.motivationAndTips || [];
  const breakdown = data?.topicBreakdown?.largeTopicsBreakdown || [];
  const revision = data?.revisionRecommendations || {};
  const adjust = data?.planAdjustments || {};

  const adjustLines = [];
  if (adjust.increaseDailyHours > 0) adjustLines.push(`Study about ${adjust.increaseDailyHours}h more per day`);
  if (adjust.decreaseDailyHours > 0) adjustLines.push(`Reduce daily study by about ${adjust.decreaseDailyHours}h`);
  if (adjust.restDaysAdded > 0) adjustLines.push(`Add ${adjust.restDaysAdded} rest day(s)`);

  return (
    <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 space-y-3 print:hidden">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-medium text-gray-800">Study coach</p>
          <p className="text-xs text-gray-500">
            Get tips based on your progress so far. Works best after you have ticked a few tasks.
          </p>
        </div>
        <button
          onClick={loadSuggestions}
          disabled={busy}
          className="shrink-0 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition disabled:opacity-60"
        >
          {busy ? 'Thinking...' : data ? 'Refresh tips' : 'Get study tips'}
        </button>
      </div>

      {error && (
        <p className="px-3 py-2 text-sm text-red-700 rounded-lg border border-red-200 bg-red-50">
          {error}
        </p>
      )}

      {data && (
        <div className="space-y-3 text-sm">
          {warnings.length > 0 && (
            <div className="px-3 py-2 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 space-y-1">
              <p className="font-medium">Warnings</p>
              {warnings.map((w, i) => (
                <p key={i}>• {w}</p>
              ))}
            </div>
          )}

          {tips.length > 0 && (
            <div className="px-3 py-2 rounded-lg border border-gray-200 bg-white space-y-1">
              <p className="font-medium text-gray-800">Tips for you</p>
              {tips.map((t, i) => (
                <p key={i} className="text-gray-600">
                  • {t}
                </p>
              ))}
            </div>
          )}

          {(revision.extraRevisionHours > 0 || (revision.topicsNeedingRevision || []).length > 0) && (
            <div className="px-3 py-2 rounded-lg border border-gray-200 bg-white space-y-1">
              <p className="font-medium text-gray-800">Revision</p>
              {revision.extraRevisionHours > 0 && (
                <p className="text-gray-600">
                  • Add about {revision.extraRevisionHours}h of extra revision
                </p>
              )}
              {(revision.topicsNeedingRevision || []).length > 0 && (
                <p className="text-gray-600">
                  • Revise soon: {revision.topicsNeedingRevision.join(', ')}
                </p>
              )}
            </div>
          )}

          {adjustLines.length > 0 && (
            <div className="px-3 py-2 rounded-lg border border-gray-200 bg-white space-y-1">
              <p className="font-medium text-gray-800">Plan adjustments</p>
              {adjustLines.map((l, i) => (
                <p key={i} className="text-gray-600">
                  • {l}
                </p>
              ))}
            </div>
          )}

          {breakdown.length > 0 && (
            <div className="px-3 py-2 rounded-lg border border-gray-200 bg-white space-y-1">
              <p className="font-medium text-gray-800">Break big topics into smaller parts</p>
              {breakdown.map((b, i) => (
                <p key={i} className="text-gray-600">
                  • {b}
                </p>
              ))}
            </div>
          )}

          {warnings.length === 0 &&
            tips.length === 0 &&
            breakdown.length === 0 &&
            adjustLines.length === 0 && (
              <p className="text-gray-500">No suggestions right now. Keep going!</p>
            )}
        </div>
      )}
    </div>
  );
};

export default SuggestionsPanel;