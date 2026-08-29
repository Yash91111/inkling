const { projects } = require('../config/projects');
const store = require('../lib/store');
const wa = require('../lib/whatsapp');

const PICKER_STEP = '__picker__';

function findProjectByAdSourceId(sourceId) {
  return projects.find((p) => p.adSourceIds?.includes(sourceId));
}

function findProjectById(id) {
  return projects.find((p) => p.id === id);
}

function getReplyId(message) {
  return message.interactive?.button_reply?.id || message.interactive?.list_reply?.id || null;
}

async function sendStep(to, project, stepKey) {
  const step = project.steps[stepKey];
  if (!step) {
    console.error(`Unknown step "${stepKey}" for project "${project.id}"`);
    return;
  }
  for (const msg of step.messages) {
    await wa.sendMessage(to, msg);
  }
  await store.setContactState(to, { projectId: project.id, currentStep: stepKey });
}

async function sendProjectPicker(to) {
  await store.setContactState(to, { projectId: null, currentStep: PICKER_STEP });
  await wa.sendMessage(to, {
    type: 'list',
    text: "Hi! 👋 Which project are you interested in?",
    buttonLabel: 'Choose project',
    sections: [
      {
        title: 'Projects',
        rows: projects.map((p) => ({ id: p.id, title: p.name })),
      },
    ],
  });
}

// Two webhook deliveries for the same contact can arrive close together
// (e.g. a quick double-tap). Process each contact's messages one at a time
// so an in-flight state update can't be read-then-overwritten by the next.
const contactQueues = new Map();
function handleIncomingMessage(message, contactProfile) {
  const phone = message.from;
  const prev = contactQueues.get(phone) || Promise.resolve();
  const next = prev
    .catch(() => {}) // don't let a prior failure jam the queue
    .then(() => processMessage(message, contactProfile));
  contactQueues.set(phone, next);
  next.finally(() => {
    if (contactQueues.get(phone) === next) contactQueues.delete(phone);
  });
  return next;
}

async function processMessage(message, contactProfile) {
  const from = message.from;
  const replyId = getReplyId(message);
  const existing = store.getContact(from);
  const name = contactProfile?.profile?.name;

  // Prospect picking a project from the fallback list.
  if (existing?.currentStep === PICKER_STEP && replyId) {
    const project = findProjectById(replyId);
    if (project) {
      return sendStep(from, project, project.entryStep);
    }
  }

  // Prospect tapping a button/list option mid-flow.
  if (existing?.projectId && replyId) {
    const project = findProjectById(existing.projectId);
    const nextStep = project?.transitions[`${existing.currentStep}:${replyId}`];
    if (project && nextStep) {
      return sendStep(from, project, nextStep);
    }
    // Tapped something with no defined transition (e.g. re-tapped an old
    // message) - nudge them back on track instead of going silent.
    return wa.sendMessage(from, {
      type: 'text',
      text: "Sorry, that option isn't available anymore — please use the latest message above.",
    });
  }

  // New conversation: resolve which project via the ad they clicked.
  const adSourceId = message.referral?.source_id;
  const project = adSourceId ? findProjectByAdSourceId(adSourceId) : null;

  if (project) {
    await store.setContactState(from, { name });
    return sendStep(from, project, project.entryStep);
  }

  // Couldn't tell which ad/project this came from - ask.
  await store.setContactState(from, { name });
  return sendProjectPicker(from);
}

module.exports = { handleIncomingMessage };
