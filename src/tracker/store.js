const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'tracker.json');

// Kept in memory as the source of truth; the JSON file is a persistence
// snapshot written after every change — same pattern as lib/store.js.
let db;
try {
  db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
} catch {
  db = { tasks: [] };
}

let writeQueue = Promise.resolve();
function persist() {
  const snapshot = JSON.stringify(db, null, 2);
  writeQueue = writeQueue.then(() => fs.promises.writeFile(DB_PATH, snapshot));
  return writeQueue;
}

function listTasks() {
  return db.tasks;
}

async function createTask({ title, type, assignee, dueDate }) {
  const now = new Date().toISOString();
  const task = {
    id: crypto.randomUUID(),
    title,
    type,
    assignee,
    status: 'todo',
    dueDate: dueDate || null,
    createdAt: now,
    startedAt: null,
    completedAt: null,
    updatedAt: now,
  };
  db.tasks.push(task);
  await persist();
  return task;
}

async function updateTaskStatus(id, status) {
  const task = db.tasks.find((t) => t.id === id);
  if (!task) return null;
  const now = new Date().toISOString();
  if (status === 'in_progress' && !task.startedAt) task.startedAt = now;
  task.completedAt = status === 'done' ? now : null;
  task.status = status;
  task.updatedAt = now;
  await persist();
  return task;
}

async function deleteTask(id) {
  const idx = db.tasks.findIndex((t) => t.id === id);
  if (idx === -1) return false;
  db.tasks.splice(idx, 1);
  await persist();
  return true;
}

module.exports = { listTasks, createTask, updateTaskStatus, deleteTask };
