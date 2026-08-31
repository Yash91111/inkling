const { members } = require('./config');

const MS_PER_HOUR = 1000 * 60 * 60;

function startOfWeek(date) {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d;
}

// Per-member snapshot: throughput, overdue, and average turnaround
// (time from first "in progress" to "done") — the core productivity signals.
function summarize(tasks) {
  const now = new Date();
  const weekStart = startOfWeek(now);

  return members.map((member) => {
    const mine = tasks.filter((t) => t.assignee === member.id);
    const done = mine.filter((t) => t.status === 'done');
    const doneThisWeek = done.filter((t) => t.completedAt && new Date(t.completedAt) >= weekStart);
    const inProgress = mine.filter((t) => t.status === 'in_progress');
    const inReview = mine.filter((t) => t.status === 'in_review');
    const overdue = mine.filter(
      (t) => t.status !== 'done' && t.dueDate && new Date(t.dueDate) < now,
    );

    const turnarounds = done
      .filter((t) => t.startedAt && t.completedAt)
      .map((t) => (new Date(t.completedAt) - new Date(t.startedAt)) / MS_PER_HOUR);
    const avgTurnaroundHours = turnarounds.length
      ? turnarounds.reduce((a, b) => a + b, 0) / turnarounds.length
      : null;

    return {
      member,
      totalTasks: mine.length,
      doneTotal: done.length,
      doneThisWeek: doneThisWeek.length,
      inProgress: inProgress.length,
      inReview: inReview.length,
      overdue: overdue.length,
      avgTurnaroundHours,
    };
  });
}

// Completed-task counts per member, bucketed by week, for a simple trend view.
function weeklyOutput(tasks, weeks = 6) {
  const now = new Date();
  const buckets = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = startOfWeek(now);
    start.setDate(start.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    buckets.push({ start, end, counts: {} });
  }

  const done = tasks.filter((t) => t.status === 'done' && t.completedAt);
  for (const task of done) {
    const completed = new Date(task.completedAt);
    const bucket = buckets.find((b) => completed >= b.start && completed < b.end);
    if (!bucket) continue;
    bucket.counts[task.assignee] = (bucket.counts[task.assignee] || 0) + 1;
  }

  return buckets.map((b) => ({
    weekStart: b.start.toISOString().slice(0, 10),
    counts: b.counts,
  }));
}

module.exports = { summarize, weeklyOutput };
