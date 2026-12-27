// Missed tasks ko aane wale dino me dobara baantne ka logic (self-adjusting plan)
// Class ke time aur padhai ke window ka dhyan rakhta hai.
// Helper functions yahan alag se likhe hain, taaki plan generation wali file ko chhedna na pade.

const START_MINUTES = { morning: 6 * 60, afternoon: 13 * 60, evening: 17 * 60, any: 16 * 60 };
const TYPE_ORDER = { study: 0, revision: 1, practice: 2 };
const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const BREAK_MIN = 10; // do sessions ke beech ka gap
const CLASS_BUFFER = 10; // class se pehle aur baad ka gap

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => new Date(`${s}T00:00:00`);
const addDays = (s, n) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return fmt(d);
};
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
const toHHMM = (min) => {
  const m = clamp(Math.round(min), 0, 24 * 60 - 1);
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};
// "16:30" ko minutes me badalta hai (galat format ho to null)
const toMinutes = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
};
const minutesOf = (day) => day.tasks.reduce((sum, t) => sum + (t.duration || 0), 0);
const hoursOf = (day) => Math.round((minutesOf(day) / 60) * 10) / 10;

/* ---------------- class timings ---------------- */

const buildClassBlocks = (dailySchedule) => {
  const blocks = {};
  Array.from(dailySchedule?.classes || []).forEach((c) => {
    const start = toMinutes(c.startTime);
    const end = toMinutes(c.endTime);
    if (start === null || end === null || end <= start) return;
    Array.from(c.days || []).forEach((d) => {
      (blocks[String(d).toLowerCase()] ||= []).push([start, end]);
    });
  });
  return blocks;
};

// Padhai ka time: uthne ke 30 min baad se sone se 30 min pehle tak
const getStudyWindow = (dailySchedule) => {
  const wake = toMinutes(dailySchedule?.wakeUp);
  const sleep = toMinutes(dailySchedule?.sleep);
  let from = (wake ?? 7 * 60) + 30;
  let to = (sleep ?? 23 * 60) - 30;
  if (to - from < 120) {
    from = 8 * 60;
    to = 22 * 60;
  }
  return { from, to };
};

// busy intervals hatakar bachi hui khali jagah nikalta hai
const freeGaps = (busy, from, to) => {
  const sorted = busy
    .map(([a, b]) => [Math.max(a, from), Math.min(b, to)])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);

  const gaps = [];
  let cursor = from;
  sorted.forEach(([a, b]) => {
    if (a > cursor) gaps.push([cursor, a]);
    cursor = Math.max(cursor, b);
  });
  if (cursor < to) gaps.push([cursor, to]);
  return gaps;
};

// Hafte me kisi bhi din sabse badi khali jagah kitni hai
const largestWeeklyGap = (classBlocks, from, to) => {
  let best = 0;
  DAY_NAMES.forEach((day) => {
    const busy = (classBlocks[day] || []).map(([a, b]) => [a - CLASS_BUFFER, b + CLASS_BUFFER]);
    freeGaps(busy, from, to).forEach(([a, b]) => {
      best = Math.max(best, b - a);
    });
  });
  return best;
};

// Din me ek session ke liye jagah dhundta hai. Preferred time ke baad wali jagah pehle dekhta hai.
const placeInDay = (busy, duration, from, to, preferred) => {
  const pieces = [];
  freeGaps(busy, from, to).forEach(([a, b]) => {
    if (b <= preferred) {
      pieces.push({ a, b, after: false });
    } else if (a >= preferred) {
      pieces.push({ a, b, after: true });
    } else {
      pieces.push({ a: preferred, b, after: true });
      if (preferred > a) pieces.push({ a, b: preferred, after: false });
    }
  });

  const ordered = [...pieces.filter((p) => p.after), ...pieces.filter((p) => !p.after)];
  const hit = ordered.find((p) => p.b - p.a >= duration);
  return hit ? [hit.a, hit.a + duration] : null;
};

/* ---------------- weekly view ---------------- */

// Weekly view ko naye din-wise plan se dobara banata hai
const buildWeeklySchedule = (days, planStart) => {
  const weeks = new Map();
  days.forEach((day) => {
    const w = Math.floor(diffDays(planStart, day.date) / 7);
    if (!weeks.has(w)) {
      weeks.set(w, { week: w + 1, startDate: day.date, endDate: day.date, minutes: 0, subj: {} });
    }
    const wk = weeks.get(w);
    wk.endDate = day.date;
    day.tasks.forEach((t) => {
      wk.minutes += t.duration || 0;
      if (t.taskType === 'study') {
        wk.subj[t.subject] ||= {};
        wk.subj[t.subject][t.topic] ||= new Set();
        wk.subj[t.subject][t.topic].add(day.date);
      }
    });
  });

  return [...weeks.values()].map((wk) => ({
    week: wk.week,
    weekNumber: wk.week,
    startDate: wk.startDate,
    endDate: wk.endDate,
    subjects: Object.entries(wk.subj).map(([subjectName, topics]) => ({
      subjectName,
      topics: Object.entries(topics).map(([title, set]) => ({ title, estimatedDays: set.size })),
    })),
    totalEstimatedHours: Math.round((wk.minutes / 60) * 10) / 10,
    completed: false,
  }));
};

/**
 * days: plan.dailyTasks (plain objects)
 * today / deadline: "YYYY-MM-DD" strings
 * dailySchedule: profile.dailySchedule (classes, wakeUp, sleep)
 */
export const rescheduleMissedTasks = ({
  days,
  dailyHours,
  preferredTiming,
  deadline,
  today,
  dailySchedule,
}) => {
  const dailyMinutes = (Number(dailyHours) || 5) * 60;
  const preferred = START_MINUTES[preferredTiming] ?? START_MINUTES.any;
  const classBlocks = buildClassBlocks(dailySchedule);
  const { from: windowStart, to: windowEnd } = getStudyWindow(dailySchedule);
  const maxGap = largestWeeklyGap(classBlocks, windowStart, windowEnd);
  const maxSession = maxGap >= 15 ? maxGap : 45;

  const all = JSON.parse(JSON.stringify(days || []));
  const planStart = all.map((d) => d.date).sort()[0] || today;

  // 1) Beeti hui tarikhon ke adhoore tasks nikalo
  const pastDays = [];
  const futureMap = new Map();
  const missed = [];
  let droppedTests = 0;

  all.forEach((day) => {
    day.tasks = day.tasks || [];
    if (day.date < today) {
      const kept = [];
      day.tasks.forEach((t) => {
        if (t.completed) {
          kept.push(t);
        } else if (t.taskType === 'assessment') {
          droppedTests += 1; // chhoota hua practice test dobara nahi lagate
        } else {
          missed.push({
            ...t,
            duration: Math.min(t.duration || 30, maxSession),
            rescheduledFrom: day.date,
            completed: false,
            status: 'pending',
          });
        }
      });
      day.tasks = kept;
      if (kept.length > 0) pastDays.push(day);
    } else {
      futureMap.set(day.date, day);
    }
  });

  if (missed.length === 0) {
    return {
      changed: false,
      summary: { moved: 0, droppedTests, overloaded: 0, message: 'No missed tasks. You are on track!' },
    };
  }

  // Study pehle, phir revision; purane din wale pehle
  missed.sort(
    (a, b) =>
      a.rescheduledFrom.localeCompare(b.rescheduledFrom) ||
      (TYPE_ORDER[a.taskType] ?? 3) - (TYPE_ORDER[b.taskType] ?? 3)
  );

  // 2) Kitne din tak jagah dhundhni hai
  const lastFuture = [...futureMap.keys()].sort().pop() || today;
  const hasDeadline = Boolean(deadline) && deadline > addDays(today, 1);
  const endDate = hasDeadline
    ? addDays(deadline, -1) // exam wale din padhai nahi
    : addDays(lastFuture > today ? lastFuture : today, 14);

  // 3) Kisi din ki khali jagah me tasks rakhne wale helpers
  const getDay = (date) => {
    let day = futureMap.get(date);
    if (!day) {
      day = { date, tasks: [], totalEstimatedHours: 0 };
      futureMap.set(date, day);
    }
    return day;
  };

  // Us din ke busy time: class (aas-paas ke gap ke saath) aur pehle se lage tasks
  const dayBusy = (day) => {
    const weekday = DAY_NAMES[parse(day.date).getDay()];
    const busy = (classBlocks[weekday] || []).map(([a, b]) => [a - CLASS_BUFFER, b + CLASS_BUFFER]);
    day.tasks.forEach((t) => {
      const s = toMinutes(t.startTime);
      const e = toMinutes(t.endTime);
      if (s !== null && e !== null && e > s) busy.push([s, e + BREAK_MIN]);
    });
    return busy;
  };

  // capped = true: din ke ghante (daily hours) se zyada nahi. Jo tasks nahi lage unhe wapas deta hai.
  const fillDays = (list, fromDate, toDate, capped) => {
    let remaining = list;
    let date = fromDate;
    while (remaining.length > 0 && date <= toDate) {
      const day = getDay(date);
      const busy = dayBusy(day);
      let used = minutesOf(day);
      const notPlaced = [];

      remaining.forEach((t) => {
        const fitsCap = !capped || used === 0 || used + t.duration <= dailyMinutes;
        const slot = fitsCap ? placeInDay(busy, t.duration, windowStart, windowEnd, preferred) : null;
        if (slot) {
          t.startTime = toHHMM(slot[0]);
          t.endTime = toHHMM(slot[1]);
          busy.push([slot[0], slot[1] + BREAK_MIN]);
          day.tasks.push(t);
          used += t.duration;
        } else {
          notPlaced.push(t);
        }
      });

      remaining = notPlaced;
      date = addDays(date, 1);
    }
    return remaining;
  };

  const firstDate = addDays(today, 1);

  // Pehle daily hours ke andar, kal se shuru karke
  const afterCap = fillDays(missed, firstDate, endDate, true);

  // Jo bach gaye unhe daily hours se zyada ho tab bhi khali jagah me lagao (aur warning do)
  const stillLeft = afterCap.length > 0 ? fillDays(afterCap, firstDate, endDate, false) : [];
  const overloadedPlaced = afterCap.length - stillLeft.length;

  // Ab bhi jagah nahi mili to aakhri din me bina fixed time ke daal do
  if (stillLeft.length > 0) {
    const last = getDay(endDate);
    stillLeft.forEach((t) => {
      delete t.startTime;
      delete t.endTime;
      last.tasks.push(t);
    });
  }

  // 4) Warnings
  const warnings = [];
  if (afterCap.length > 0) {
    const leftMinutes = afterCap.reduce((s, t) => s + t.duration, 0);
    const daysLeft = Math.max(1, diffDays(today, endDate));
    const extraPerDay = Math.ceil((leftMinutes / 60 / daysLeft) * 10) / 10;
    warnings.push(
      `There was not enough room within your daily study hours for ${afterCap.length} missed task(s) ` +
        `(about ${Math.round(leftMinutes / 6) / 10}h), so some days now have more study than usual. ` +
        `Add about ${extraPerDay}h of study per day, or drop the least important topics.`
    );
  }
  if (stillLeft.length > 0) {
    warnings.push(
      `${stillLeft.length} task(s) could not be fitted around your classes. They were added to ${endDate} without a fixed time.`
    );
  }

  // 5) Final plan taiyar karo
  const finalDays = [...pastDays, ...futureMap.values()]
    .filter((d) => d.tasks.length > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  finalDays.forEach((d) => {
    if (d.date >= today) {
      d.tasks.sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
    }
    d.totalEstimatedHours = hoursOf(d);
  });

  const moved = missed.length;
  return {
    changed: true,
    days: finalDays,
    weeklySchedule: buildWeeklySchedule(finalDays, planStart),
    warnings,
    summary: {
      moved,
      droppedTests,
      overloaded: afterCap.length,
      message:
        `Moved ${moved} missed task(s) to the coming days, around your classes.` +
        (droppedTests ? ` Skipped ${droppedTests} missed practice test(s).` : '') +
        (afterCap.length ? ' Some days are overloaded, see the warning.' : ''),
    },
  };
};