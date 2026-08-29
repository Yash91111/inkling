const crypto = require('crypto');
const express = require('express');
const engine = require('../flow/engine');
const wa = require('../lib/whatsapp');

const router = express.Router();

// Meta calls this once when you register/verify the webhook URL.
router.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

function verifySignature(req, res, next) {
  const signature = req.get('x-hub-signature-256');
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!signature || !appSecret || !req.rawBody) {
    return res.sendStatus(401);
  }
  const expected =
    'sha256=' + crypto.createHmac('sha256', appSecret).update(req.rawBody).digest('hex');
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return res.sendStatus(401);
  }
  next();
}

// Meta calls this for every inbound message / status update.
router.post('/webhook', verifySignature, (req, res) => {
  // Ack immediately - Meta expects a fast 200 and will retry (and eventually
  // give up) if the response is slow, so do the real work after responding.
  res.sendStatus(200);

  const value = req.body?.entry?.[0]?.changes?.[0]?.value;
  const message = value?.messages?.[0];
  if (!message) return; // delivery/read status update, or other event - ignore

  const contactProfile = value.contacts?.[0];

  wa.markAsRead(message.id).catch(() => {});
  engine.handleIncomingMessage(message, contactProfile).catch((err) => {
    console.error('Error handling incoming message:', err);
  });
});

module.exports = router;
