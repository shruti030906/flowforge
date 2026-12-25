# FlowForge — no-code workflow automation

FlowForge is a single-user automation studio. The editor, **Relay**, lets you connect a form, webhook or timer to a series of actions. Drag steps into order, test a payload and inspect each attempt in the run history. The moon and sun buttons switch themes and save your preference in the browser.

The sample **Lead onboarding** workflow shows how a submission moves through the engine.

```mermaid
flowchart LR
    A[Form submitted] --> B{Email present?}
    B -->|No| C[Mark run filtered]
    B -->|Yes| D[Save lead]
    D --> E[Send inbox notification]
    E -->|Success| F[Complete]
    E -->|Failure| G{Retries left?}
    G -->|Yes| H[Wait with exponential backoff]
    H --> E
    G -->|No| I[Mark run failed]
```

| Component | Implementation |
| --- | --- |
| Editor | React, Vite, Lucide icons |
| API and scheduler | Node.js, Express |
| Local mode | SQLite and in-process execution |
| Docker Compose mode | MongoDB, Redis and BullMQ |

## Run locally

Install Node.js 24 and Git. In a terminal, run

```sh
git clone https://github.com/shruti030906/flowforge.git
cd flowforge
npm ci
npm run build
npm start
```

Open http://127.0.0.1:3000. SQLite stores state in relay.db. Run `npm test` for isolated API tests on port 3098. Rebuild after UI changes.

## Try the sample workflow

1. Select the trigger on Lead onboarding. Open form and submit a name and email. Expand the completed run, then open Inbox & records on the left to view the saved lead and interpolated notification.
2. Submit without email to demonstrate an early stop. The Filter requires a nonempty field.
3. Choose Test run and check Fail first notification attempt. Inspect the retry log after one second. Set retries to zero to demonstrate terminal failure.
4. Add Generate report at the bottom. Change the trigger to Schedule, set one minute, and save while active. Leave the server running. Download the report from Inbox & records. It includes this workflow's records within the latest 200 workspace outputs. Pause and save when done.
5. For webhook ingestion switch to **Webhook**, activate, save and use **Show URL**. Leave the server running. In a second PowerShell tab, replace `<URL>` with the copied URL and run the command below.

```powershell
Invoke-RestMethod -Method Post -Uri '<URL>' -ContentType 'application/json' -Body '{"name":"Alex","email":"alex@example.com"}'
```

Test runs execute real actions even when paused. Notifications stay in the application. Templates accept flat JSON keys like {{name}}. The activity views show the latest 200 entries across workflows.

## MongoDB and Redis

Stop the local server first. With Docker Compose installed run `docker compose up --build`. This starts a separate workspace with MongoDB storage and a Redis-backed BullMQ worker inside the Node process. Named volumes preserve data. Use `docker compose down` to stop.

The API snapshots the workflow and payload at submission. The worker evaluates steps in order. Each output uses a run ID and step index for repeatable writes. Failed actions wait 1, 2, 4 or 8 seconds depending on retry settings. The scheduler checks every two seconds and coalesces missed intervals. Run one app replica to avoid duplicate scheduling.

## Scope

Local portfolio demo. Use synthetic data. No authentication, tenant isolation or public webhook verification. Keep the app on loopback. Before public deployment add access controls, signed ingress, rate limits, retention policies and atomic scheduling. Local recovery checks the most recent 200 runs. Database writes and queue submission are separate operations.

## Integration tests

Run `npm test` with port 3098 free. The suite starts a separate server with an in-memory SQLite database. It checks that incomplete submissions stop at the filter, notification retries avoid duplicate records, webhooks generate reports, and paused workflows reject submissions. The suite does not exercise Docker services.
