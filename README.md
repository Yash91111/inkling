# inkling WhatsApp bot

This repo also includes a standalone **Design Team Tracker** — see
[Design Team Tracker](#design-team-tracker) below. It's independent of the
WhatsApp bot (its own server, own port, no WhatsApp env vars needed).


Automatically replies to prospects who click your Meta Click-to-WhatsApp ads:
sends the right project's info, then branches into follow-up messages based
on which button they tap.

## How it works

1. A prospect clicks your Click-to-WhatsApp ad and sends a message.
2. Meta forwards that message to this server via a webhook.
3. The bot looks at which ad they clicked (`referral.source_id` in the
   payload) and matches it to a project in `src/config/projects.js`.
4. It sends that project's welcome message + buttons automatically.
5. Whichever button the prospect taps, the bot looks up the next step for
   that tap and sends it — and so on, following the flow you defined.
6. If it can't tell which ad they came from (e.g. testing, or an ad you
   haven't mapped yet), it asks them to pick a project from a list first.

Conversation state per contact (which project, which step) is stored in
`data/conversations.json`. That's fine for getting started; see
[Production hardening](#production-hardening) before you scale this up.

## 1. Set up Meta / WhatsApp access

You need a **Meta Business Account** with **WhatsApp Business Platform**
access (this is different from the free WhatsApp Business app you've been
using — it's the official API product).

1. Go to [developers.facebook.com](https://developers.facebook.com) → create
   an App → choose type **Business** → add the **WhatsApp** product.
2. Under WhatsApp → API Setup you'll get a **test phone number** for free to
   develop with (messages only reach numbers you add as testers). When
   you're ready to go live, add your real WhatsApp Business number instead —
   this requires Meta Business verification.
3. Generate a **permanent access token**: Business Settings → Users →
   System Users → create one, assign it the WhatsApp app with `whatsapp_business_messaging`
   permission, generate a token with no expiry. (The token shown by default
   in API Setup is temporary — 24 hours — fine for the first test, but you'll
   want the permanent one before going live.)
4. Note down:
   - **Phone number ID** (WhatsApp → API Setup page)
   - **Permanent access token** (from the System User step)
   - **App Secret** (App Settings → Basic)

## 2. Configure this project

```bash
npm install
cp .env.example .env
```

Fill in `.env`:

```
WHATSAPP_TOKEN=<permanent access token>
WHATSAPP_PHONE_NUMBER_ID=<phone number id>
WHATSAPP_VERIFY_TOKEN=<make up any random string>
WHATSAPP_APP_SECRET=<app secret>
```

## 3. Define your projects and flows

Edit `src/config/projects.js`. Each project needs:

- `adSourceIds`: the Ad ID(s) of the Click-to-WhatsApp ad(s) that should
  route into this project. Find it in Ads Manager → Columns → add "Ad ID",
  or open the ad and check the URL.
- `steps`: each step sends one or more messages (text, buttons, list, or
  document) and then waits for a tap.
- `transitions`: maps `"stepKey:buttonId"` → the next step to run.

The sample project shows the pattern — copy it for each real project/label
you currently use, matching your existing labels (e.g. one project entry per
label you tag leads with today).

## 4. Run it locally and connect the webhook

```bash
npm start
```

Meta needs to reach this server over HTTPS from the internet. For local
testing, expose it with a tunnel:

```bash
ngrok http 3000
```

Then in the Meta App dashboard → WhatsApp → Configuration:

- **Callback URL**: `https://<your-ngrok-subdomain>.ngrok-free.app/webhook`
- **Verify token**: the same value you put in `WHATSAPP_VERIFY_TOKEN`
- Click **Verify and save**, then subscribe to the `messages` webhook field.

## 5. Test it

- In API Setup, add your own phone as a tester number.
- Send a WhatsApp message to your test number (simulating a lead) — for a
  proper test, include `referral` data by actually clicking your real
  Click-to-WhatsApp ad (or ask Meta support how to simulate `source_id` in
  the sandbox — otherwise it'll just fall back to the project picker, which
  is also worth testing).
- Tap through the buttons and confirm each step sends what you expect.

## Important: the 24-hour messaging window

This bot's *reactive* flow (replying to whatever the prospect just tapped or
sent) works anytime, because it's always responding within an active
conversation. But if you ever want to **proactively** message a lead who
hasn't replied in over 24 hours (e.g. "still interested?"), WhatsApp requires
a pre-approved **message template** for that — free-form text is blocked
outside the 24-hour window. Templates are submitted for approval in the Meta
App dashboard under WhatsApp → Message Templates. This repo's flows don't
currently send anything outside that window — they're purely reactive to
what the prospect does.

## Production hardening

Before running this at real volume, consider:

- Swap `data/conversations.json` for a real database (Postgres/SQLite) —
  the current JSON-file store is fine for testing but isn't built for
  concurrent scale or crash-safety.
- Deploy behind a process manager / host that keeps it always running
  (Render, Railway, Fly.io, or a small VPS with `pm2`) — Meta expects your
  webhook to respond quickly and will retry (then eventually disable) a
  webhook that's frequently unreachable.
- Add logging/alerting so a failed send doesn't go unnoticed (currently it's
  just `console.error`).
- If you want idle-nudge follow-ups ("haven't heard back, still interested?")
  sent after a delay, you'll need a job scheduler (e.g. `node-cron` + a
  durable queue) plus an approved template for anything beyond 24 hours.

## Design Team Tracker

A lightweight tool for your graphic designer and video editor: a shared task
board plus a productivity dashboard (turnaround time, weekly output,
overdue work). It's a separate app from the WhatsApp bot above — own
server, own port, no WhatsApp credentials required.

### Run it

```bash
npm install     # if you haven't already
npm run tracker
```

Open **http://localhost:4000** (or whatever `TRACKER_PORT` you set in
`.env`). Everything two people need is on one page — no login, since it's
built for a 2-3 person internal team.

### How it works

- **Board**: four columns — To Do, In Progress, In Review, Done. Add a task
  with a title, type (graphic/video), assignee, and optional due date.
  Moving a card to "In Progress" stamps a start time; moving it to "Done"
  stamps a completion time and locks in that task's turnaround.
- **Dashboard cards** (top of page), per person:
  - Tasks completed this week
  - Currently in progress / in review
  - Average turnaround time (start → done)
  - Overdue tasks (past due date, not yet done) — the number to watch
- **Weekly output chart**: completed-task counts per person over the last
  6 weeks, so you can see trend, not just a snapshot.

### Making it fit your team

- Edit `src/tracker/config.js` to use real names instead of "Graphic
  Designer" / "Video Editor" (add more people the same way if the team
  grows).
- Data is stored in `data/tracker.json` (auto-created, gitignored) — same
  pattern as the WhatsApp bot's conversation store. Fine for a small team;
  swap for a real database if you need multi-machine access or backups.
- Turnaround and overdue numbers are only meaningful if the team actually
  moves cards as work happens — treat "move it when it moves" as the one
  habit that makes the dashboard trustworthy.
