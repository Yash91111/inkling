// Define one entry per project/campaign you run Click-to-WhatsApp ads for.
//
// adSourceIds: the Meta Ad ID(s) for the ad(s) that should route into this
// project. Find it in Ads Manager -> the ad's columns -> "Ad ID" (or the URL
// when you open the ad). When a prospect clicks the ad and messages you, Meta
// includes that ad's ID in the webhook payload (message.referral.source_id),
// so the bot uses it to pick the right project automatically. If it can't
// match an ad ID (e.g. an organic message, or you haven't filled this in
// yet), it falls back to asking the prospect to pick from a list.
//
// steps: a small state machine. Each step sends one or more messages, then
// waits for the prospect to tap a button (or list option). "entryStep" is
// the first step sent as soon as the project is resolved.
//
// transitions: maps "currentStepKey:buttonIdTapped" -> nextStepKey. Add a
// row here every time you add a button whose tap should move the
// conversation forward.

const projects = [
  {
    id: 'skyline-heights',
    name: 'Skyline Heights',
    adSourceIds: [], // <-- put your Ad ID(s) here, e.g. ['120211112223334']
    entryStep: 'welcome',
    steps: {
      welcome: {
        messages: [
          { type: 'text', text: 'Hi! 👋 Thanks for your interest in Skyline Heights. How can we help?' },
          {
            type: 'buttons',
            text: 'Pick an option below:',
            buttons: [
              { id: 'pricing', title: 'See pricing' },
              { id: 'callback', title: 'Request callback' },
              { id: 'brochure', title: 'Get brochure' },
            ],
          },
        ],
      },
      pricing: {
        messages: [
          { type: 'text', text: '2BHK starts at ₹85L, 3BHK at ₹1.2Cr. Possession begins Dec 2026.' },
          {
            type: 'buttons',
            text: 'Would you like to schedule a site visit?',
            buttons: [
              { id: 'visit_yes', title: 'Yes, book a visit' },
              { id: 'visit_no', title: 'Not right now' },
            ],
          },
        ],
      },
      callback: {
        messages: [
          { type: 'text', text: 'Got it — our sales team will call you within a few hours. Meanwhile, here\'s our brochure:' },
          { type: 'document', link: 'https://example.com/brochure.pdf', filename: 'Skyline-Heights-Brochure.pdf' },
        ],
      },
      brochure: {
        messages: [
          { type: 'document', link: 'https://example.com/brochure.pdf', filename: 'Skyline-Heights-Brochure.pdf' },
          { type: 'text', text: 'Let us know if you have any questions!' },
        ],
      },
      book_visit: {
        messages: [
          { type: 'text', text: 'Great! Please share your preferred date and time, and our team will confirm the slot.' },
        ],
      },
      nurture: {
        messages: [
          { type: 'text', text: 'No problem — we\'ll check back with you soon. Feel free to message us anytime with questions.' },
        ],
      },
    },
    transitions: {
      'welcome:pricing': 'pricing',
      'welcome:callback': 'callback',
      'welcome:brochure': 'brochure',
      'pricing:visit_yes': 'book_visit',
      'pricing:visit_no': 'nurture',
    },
  },
];

module.exports = { projects };
