const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'conversations.json');

// Kept in memory as the source of truth; the JSON file is a persistence
// snapshot written after every change. Avoids read-modify-write races
// between concurrent webhook events that a naive load()-then-save() would hit.
let db;
try {
  db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
} catch {
  db = {};
}

let writeQueue = Promise.resolve();
function persist() {
  const snapshot = JSON.stringify(db, null, 2);
  writeQueue = writeQueue.then(() => fs.promises.writeFile(DB_PATH, snapshot));
  return writeQueue;
}

function getContact(phone) {
  return db[phone] || null;
}

async function setContactState(phone, patch) {
  db[phone] = {
    ...db[phone],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await persist();
  return db[phone];
}

module.exports = { getContact, setContactState };
