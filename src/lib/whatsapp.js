const axios = require('axios');

const API_VERSION = process.env.WHATSAPP_API_VERSION || 'v20.0';
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
const TOKEN = process.env.WHATSAPP_TOKEN;

const client = axios.create({
  baseURL: `https://graph.facebook.com/${API_VERSION}/${PHONE_NUMBER_ID}`,
  headers: { Authorization: `Bearer ${TOKEN}` },
});

// msg is one of:
//  { type: 'text', text }
//  { type: 'buttons', text, buttons: [{ id, title }] }  (max 3 buttons)
//  { type: 'list', text, buttonLabel, sections: [{ title, rows: [{ id, title, description }] }] }
//  { type: 'document', link, filename, caption }
function toPayload(to, msg) {
  const base = { messaging_product: 'whatsapp', to };

  switch (msg.type) {
    case 'text':
      return { ...base, type: 'text', text: { body: msg.text } };

    case 'buttons':
      return {
        ...base,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: msg.text },
          action: {
            buttons: msg.buttons.slice(0, 3).map((b) => ({
              type: 'reply',
              reply: { id: b.id, title: b.title.slice(0, 20) },
            })),
          },
        },
      };

    case 'list':
      return {
        ...base,
        type: 'interactive',
        interactive: {
          type: 'list',
          body: { text: msg.text },
          action: {
            button: msg.buttonLabel || 'Choose',
            sections: msg.sections,
          },
        },
      };

    case 'document':
      return {
        ...base,
        type: 'document',
        document: { link: msg.link, filename: msg.filename, caption: msg.caption },
      };

    default:
      throw new Error(`Unknown message type: ${msg.type}`);
  }
}

async function sendMessage(to, msg) {
  const payload = toPayload(to, msg);
  try {
    await client.post('/messages', payload);
  } catch (err) {
    console.error('WhatsApp send failed:', err.response?.data || err.message);
  }
}

async function markAsRead(messageId) {
  try {
    await client.post('/messages', {
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: messageId,
    });
  } catch (err) {
    console.error('WhatsApp mark-as-read failed:', err.response?.data || err.message);
  }
}

module.exports = { sendMessage, markAsRead };
