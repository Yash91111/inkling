const express = require('express');
const store = require('./store');
const reports = require('./reports');
const { members } = require('./config');

const router = express.Router();

const VALID_STATUSES = ['todo', 'in_progress', 'in_review', 'done'];
const VALID_TYPES = ['graphic', 'video'];

router.get('/api/members', (_req, res) => res.json(members));

router.get('/api/tasks', (_req, res) => res.json(store.listTasks()));

router.post('/api/tasks', async (req, res) => {
  const { title, type, assignee, dueDate } = req.body || {};
  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: 'title is required' });
  }
  if (!VALID_TYPES.includes(type)) {
    return res.status(400).json({ error: `type must be one of: ${VALID_TYPES.join(', ')}` });
  }
  if (!members.some((m) => m.id === assignee)) {
    return res.status(400).json({ error: 'unknown assignee' });
  }
  const task = await store.createTask({ title: String(title).trim(), type, assignee, dueDate });
  res.status(201).json(task);
});

router.patch('/api/tasks/:id/status', async (req, res) => {
  const { status } = req.body || {};
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${VALID_STATUSES.join(', ')}` });
  }
  const task = await store.updateTaskStatus(req.params.id, status);
  if (!task) return res.sendStatus(404);
  res.json(task);
});

router.delete('/api/tasks/:id', async (req, res) => {
  const ok = await store.deleteTask(req.params.id);
  if (!ok) return res.sendStatus(404);
  res.sendStatus(204);
});

router.get('/api/reports/summary', (_req, res) => {
  res.json(reports.summarize(store.listTasks()));
});

router.get('/api/reports/weekly-output', (req, res) => {
  const weeks = Number(req.query.weeks) || 6;
  res.json(reports.weeklyOutput(store.listTasks(), weeks));
});

module.exports = router;
