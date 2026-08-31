const STATUS_FLOW = ['todo', 'in_progress', 'in_review', 'done'];
const STATUS_LABEL = { todo: 'Start', in_progress: 'Send to review', in_review: 'Mark done', done: 'Reopen' };

let members = [];

async function api(path, options) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.status === 204 ? null : res.json();
}

function memberName(id) {
  return members.find((m) => m.id === id)?.name || id;
}

function fmtHours(hours) {
  if (hours == null) return '—';
  if (hours < 24) return `${hours.toFixed(1)}h`;
  return `${(hours / 24).toFixed(1)}d`;
}

function isOverdue(task) {
  return task.status !== 'done' && task.dueDate && new Date(task.dueDate) < new Date();
}

function renderStats(summary) {
  const el = document.getElementById('stats');
  el.innerHTML = summary
    .map(
      (s) => `
    <div class="stat-card">
      <h3><span class="dot ${s.member.role}"></span>${s.member.name}</h3>
      <div class="stat-row"><span>Done this week</span><strong>${s.doneThisWeek}</strong></div>
      <div class="stat-row"><span>In progress</span><strong>${s.inProgress}</strong></div>
      <div class="stat-row"><span>In review</span><strong>${s.inReview}</strong></div>
      <div class="stat-row"><span>Avg turnaround</span><strong>${fmtHours(s.avgTurnaroundHours)}</strong></div>
      <div class="stat-row ${s.overdue > 0 ? 'warn' : ''}"><span>Overdue</span><strong>${s.overdue}</strong></div>
    </div>`,
    )
    .join('');
}

function renderChart(weeks) {
  const el = document.getElementById('chart');
  const max = Math.max(1, ...weeks.flatMap((w) => Object.values(w.counts)));
  el.innerHTML = weeks
    .map((w) => {
      const bars = members
        .map((m) => {
          const count = w.counts[m.id] || 0;
          const height = Math.round((count / max) * 100);
          return `<div class="chart-bar ${m.role}" style="height:${height}%" title="${m.name}: ${count}"></div>`;
        })
        .join('');
      const label = new Date(w.weekStart).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      return `<div class="chart-bar-group"><div class="chart-bars">${bars}</div><div class="chart-label">${label}</div></div>`;
    })
    .join('');
}

function renderBoard(tasks) {
  for (const status of STATUS_FLOW) {
    const columnEl = document.querySelector(`[data-column="${status}"]`);
    const columnTasks = tasks
      .filter((t) => t.status === status)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    if (!columnTasks.length) {
      columnEl.innerHTML = `<div class="empty">Nothing here</div>`;
      continue;
    }

    columnEl.innerHTML = columnTasks
      .map((t) => {
        const nextStatus = status === 'done' ? 'todo' : STATUS_FLOW[STATUS_FLOW.indexOf(status) + 1];
        const dueLabel = t.dueDate
          ? `<span class="card-due ${isOverdue(t) ? 'overdue' : ''}">Due ${new Date(t.dueDate).toLocaleDateString()}</span>`
          : '<span></span>';
        return `
        <div class="card" data-id="${t.id}">
          <div class="card-title">${escapeHtml(t.title)}</div>
          <div class="card-meta">
            <span class="type-tag ${t.type}">${t.type}</span>
            <span>${memberName(t.assignee)}</span>
          </div>
          <div class="card-meta">${dueLabel}</div>
          <div class="card-actions">
            <button data-action="advance" data-next="${nextStatus}">${STATUS_LABEL[status]}</button>
            <button data-action="delete" class="delete">Delete</button>
          </div>
        </div>`;
      })
      .join('');
  }
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function refresh() {
  const [tasks, summary, weeklyOutput] = await Promise.all([
    api('/api/tasks'),
    api('/api/reports/summary'),
    api('/api/reports/weekly-output?weeks=6'),
  ]);
  renderStats(summary);
  renderChart(weeklyOutput);
  renderBoard(tasks);
}

document.getElementById('board').addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const card = e.target.closest('.card');
  const id = card.dataset.id;
  try {
    if (btn.dataset.action === 'advance') {
      await api(`/api/tasks/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: btn.dataset.next }) });
    } else if (btn.dataset.action === 'delete') {
      if (!confirm('Delete this task?')) return;
      await api(`/api/tasks/${id}`, { method: 'DELETE' });
    }
    await refresh();
  } catch (err) {
    alert(err.message);
  }
});

const dialog = document.getElementById('newTaskDialog');
document.getElementById('newTaskBtn').addEventListener('click', () => dialog.showModal());
document.getElementById('cancelBtn').addEventListener('click', () => dialog.close());

document.getElementById('newTaskForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  const payload = {
    title: form.get('title'),
    type: form.get('type'),
    assignee: form.get('assignee'),
    dueDate: form.get('dueDate') || null,
  };
  try {
    await api('/api/tasks', { method: 'POST', body: JSON.stringify(payload) });
    dialog.close();
    e.target.reset();
    await refresh();
  } catch (err) {
    alert(err.message);
  }
});

async function init() {
  members = await api('/api/members');
  const select = document.getElementById('assigneeSelect');
  select.innerHTML = members.map((m) => `<option value="${m.id}">${m.name}</option>`).join('');
  await refresh();
  setInterval(refresh, 30000);
}

init();
