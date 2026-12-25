# FlowForge — No-code workflow automation

FlowForge turns repeated tasks into reusable workflows. For example, when a lead submits a form, FlowForge can check for an email address, save the lead and notify you in the app. Configure each step in **Relay**, the visual editor, and inspect the run history to see what happened.

[See screenshots](#screenshots) · [Run locally](#installation-and-setup) · [Try a webhook](#test-a-webhook)

## Key features

- **Visual editor** — Insert actions between steps, drag cards to reorder them or use the arrow controls. Zoom the canvas and switch between light and dark themes.
- **Three triggers** — Start a workflow from a built-in form, an incoming JSON webhook or a repeating schedule measured in minutes.
- **Conditional filters** — Continue when a required field has a value. Otherwise, stop the run with a `Filtered` status and record the missing field.
- **Records and notifications** — Save submissions and personalize inbox messages with fields such as `{{name}}` and `{{email}}`.
- **Scheduled reports** — Generate downloadable JSON reports using the workflow's saved records among the latest 200 workspace outputs.
- **Retries and error handling** — Configure up to four retries per action. Delays double from one to eight seconds. Inspect failed attempts in run history or simulate a notification failure during a test.

## Tech stack

| Layer | Technology |
| --- | --- |
| Visual editor | React, Vite, Lucide React, CSS |
| HTTP API and incoming webhooks | Node.js, Express |
| Local storage and execution | SQLite via `node:sqlite`, in-process worker |
| Containerized storage and queue | MongoDB, Redis, BullMQ, Docker Compose |
| Integration tests | Node.js test runner and strict assertions |

## System architecture

```mermaid
flowchart TD
    UI[React editor] -->|Save workflows and submit forms| API[Express API]
    Hook[Incoming webhook] -->|POST JSON| API
    API --> Run[Create run with workflow snapshot]
    Timer[Interval scheduler] --> Run
    Run -->|Local| Engine[Workflow engine]
    Run -->|Docker Compose| Queue[BullMQ on Redis]
    Queue --> Engine
    Engine -->|Run logs and outputs| DB[(SQLite or MongoDB)]
    API <-->|Workflows and activity| DB
    Timer -->|Read due workflows| DB
    UI -->|Poll every two seconds| API
```

The server saves a copy of the workflow and input for each run. The worker evaluates steps in order. Each output has a key derived from the run ID and step position, so retrying a notification does not create a second lead record.

The scheduler checks for due workflows every two seconds while the server runs. It combines missed intervals into one run. Use one app replica to avoid duplicate scheduling.

## Screenshots

**Lead onboarding in dark mode** — A webhook sends data through an email filter, a record-saving step and an inbox notification.

![Dark editor with the webhook trigger selected and retry settings visible](docs/screenshots/editor.jpg)

**Notification settings in light mode** — Select the notification card to edit the message template.

![Light editor showing the notification template with name and email fields](docs/screenshots/notification.jpg)

## Installation and setup

### Run locally

Install Git and Node.js 24 with npm. The default setup uses SQLite and requires no external services.

```sh
git clone https://github.com/shruti030906/flowforge.git
cd flowforge
npm ci
npm run build
npm start
```

Open [Relay at 127.0.0.1:3000](http://127.0.0.1:3000). Keep the terminal running. Local data is stored in `relay.db`. Run `npm run build` again after editing the frontend.

> Use synthetic data and keep the server on loopback. This single-user demo has no authentication or webhook signature verification. Test runs perform real actions, even when a workflow is paused.

### Try the sample workflow

1. On a fresh installation, open **Lead onboarding** and select **Form submission**. Click **Open form**, enter a name and email, then submit.
2. Expand the completed run in **Run history**. Open **Inbox & records** to see the saved lead and notification.
3. Submit another form with the email blank. The run should stop at the filter.
4. Set **Retries per action** to at least one, save and select **Test run**. Check **Fail first notification attempt** and submit. The log should show a failed attempt followed by success.

For a scheduled report, use the same workflow so it has access to the saved leads. Replace the filter and other actions with a single **Generate report** step. Select **Schedule**, set a one-minute interval, activate and save. Download the report from **Inbox & records**, then pause and save to stop the timer.

### Test a webhook

To reproduce the screenshots, select **Webhook** on the original lead workflow, activate it and save. Click **Show URL**. In a second PowerShell tab, replace `<URL>` with the displayed address and run this single line.

```powershell
Invoke-RestMethod -Method Post -Uri '<URL>' -ContentType 'application/json' -Body '{"name":"Alex","email":"alex@example.com"}'
```

The API returns a run ID. Check **Run history** for the final result.

### Run with MongoDB and Redis

Stop the local server first to free port 3000. With Docker Compose installed, run the following from the repository root.

```sh
docker compose up --build
```

Open the same local URL. This mode uses a separate MongoDB workspace and a Redis-backed queue. The BullMQ worker runs inside the Node.js process. Run `docker compose down` to stop the services while keeping their named volumes.

### Run integration tests

Run `npm test` with port 3098 free. The suite uses a separate server and in-memory SQLite database. It covers filtering, notification retry recovery without duplicate records, webhook reporting and rejection of paused submissions. Docker services are outside this suite.

## Project structure

| Path | Purpose |
| --- | --- |
| [index.html](index.html) | App entry point and saved theme initialization |
| [main.jsx](main.jsx) | Workflow canvas, settings, dialogs and activity views |
| [style.css](style.css) | Responsive layout and theme styles |
| [server.mjs](server.mjs) | Express routes, persistence, scheduling and step execution |
| [test.mjs](test.mjs) | API integration tests |
| [package.json](package.json) | Scripts and dependencies |
| [Dockerfile](Dockerfile) and [compose.yaml](compose.yaml) | Container build and service configuration |
| [docs/screenshots/](docs/screenshots/) | Editor screenshots used in this README |

## Future improvements

- Add conditional branching with separate action paths for true and false outcomes.
- Support external email and chat notifications alongside the in-app inbox.
- Add user accounts, workspace isolation, signed webhooks and rate limits before public deployment.
- Coordinate scheduling across multiple workers and recover jobs interrupted between database writes and queue submission.
- Add pagination for older runs and reports that cover the full record history.
