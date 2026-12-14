# Repovet operations

All commands run from the repository root. See the [local setup](../README.md#run-locally) and [environment example](.env.example). The API loads `backend/.env` once at startup. Environment variables supplied by the host take precedence. Keep secrets out of Vite variables, logs and version control.

## Before switching traffic

1. Back up MongoDB and rehearse the upgrade on a separate database. Check restore access and protect backups containing resumes and submitted answers.
2. Set `NODE_ENV=production`, `MONGODB_URI`, the provider credentials and `CORS_ORIGIN`. Use a comma-separated list of exact HTTPS origins including the port if necessary, without paths or trailing slashes. Keep the API and frontend on the same origin. Share the same optional `SESSION_OWNER_SECRET` across workers and restarts. Adding, changing or removing it later invalidates browser associations.
3. Serve `frontend/dist` with a fallback to `index.html` for application routes. Proxy `/api` to Node, preserve cookies and allow uploads slightly larger than 10 MiB for multipart overhead. Disable buffering on the event stream. Allow at least 120 seconds for long requests with the default workflow deadline. Keep readiness probes separate from the browser fallback.
4. Leave `TRUST_PROXY=0` for a direct connection. Behind a trusted reverse proxy, set the exact number of trusted hops only if clients cannot bypass them and the proxy overwrites forwarded headers. Use `RATE_LIMIT_STORE=mongo` for multiple processes. Inference queues, parser slots, GitHub caching and stream limits are per process. Account for the combined concurrency when sizing the deployment.
5. Drain the old API before enabling new writers. New sessions embed responses and reports in one document. Old servers use separate collections and cannot safely serve these records. Deploy the frontend and API together. In a rollback, stop writes first and reconcile any new records before restoring an older database snapshot.
6. Start with `npm start`. The API listens on `PORT` (5000 by default). Allow database connection retries and index creation before routing traffic. Check readiness, run a synthetic interview on staging, reload it, print its report, then verify deletion. Allow more than `SHUTDOWN_TIMEOUT_MS` (10 seconds by default) for SIGTERM or SIGINT.

`bash deploy.sh` installs locked dependencies, runs tests and builds the frontend in a fresh release directory. The host handles release selection, secret injection and activation. Set `REPOVET_PM2_RESTART=1` only if PM2 already manages `repovet-backend` in the selected directory. This option restarts the process and checks local readiness. The script does not fetch code or manage Git history.

## Probes and diagnostics

| Endpoint | Meaning |
| --- | --- |
| `GET /health` | The HTTP process is responding. |
| `GET /ready` | Returns 200 after startup with a connected database, initialized indexes and configured providers for interviews and reviews. Returns 503 while unavailable. No paid inference is attempted. |
| `GET /api/health` | Existing endpoint with database connectivity status. |

Use the response `X-Request-Id` to correlate failures with structured logs. A 200 readiness response cannot verify key validity, provider quotas, email delivery or upstream availability. Keep reverse proxy logs free of cookies, request bodies, job keys and session IDs. Configure `EMAIL_USER`, `EMAIL_PASS` and SMTP settings for the contact form. `CONTACT_EMAIL` defaults to the sender account. The form waits for SMTP acceptance. The two optional Discord webhooks receive throttled event names. Interview writes do not wait for notifications.

## Browser ownership and retention

A new anonymous visitor receives an HTTP-only, SameSite Strict cookie when creating an interview or requesting a recovery ID. Production uses the Secure, host-only `__Host-repovet` cookie. Its lifetime is 365 days from issuance. Another browser, a different hostname, cleared site data or an expired cookie can prevent access. People sharing the same browser profile can access its interviews. This is browser possession, not an account login.

A session URL alone cannot open, change or delete an interview. API clients must retain and return the cookie. Missing, expired, deleted and inaccessible interviews return 404. Browser history entries and drafts are local. Clearing them does not delete server records. Use **Delete session data** before clearing cookies.

Automatic expiry is off by default. Set `SESSION_RETENTION_DAYS` to a positive number for newly created or recovered interviews. Existing records keep their current expiry. Expired records are hidden from queries. A one-minute sweep removes expired records and finishes interrupted deletions, including associated legacy data when applicable. A failed setup clears the resume and repository URLs and expires after an hour. Backups and external providers have separate retention policies.

### Recover an older session

Sessions created before browser ownership remain inaccessible until an operator links an unowned record. There is no automatic claim based on the URL.

1. Independently verify the original candidate’s ownership. If ownership cannot be established, leave the record unlinked.
2. In the intended browser on the production site, open **Opening an older interview?** and choose **Show recovery ID**. This calls `GET /api/owner`. The displayed hash identifies the destination browser. It does not prove ownership of the old session. Never request the raw cookie.
3. Confirm the target database and back up the record. Replace both arguments in the following operator command.

```sh
npm run recover:legacy --prefix backend -- <sessionId> <recoveryId>
```

The command accepts a 24-character hexadecimal session ID and a 64-character hexadecimal recovery ID. It copies the legacy resume and responses into an unowned session, preserves its report and refuses to reassign an existing owner. Old source records remain until deletion. Check the interview in the linked browser. Historical scores may predate answer revisions and cannot be independently verified by migration. Older reports may lack score components. This procedure cannot recover an already linked session after cookie loss.

## Model selection

Groq is the default. Supply `GROQ_API_KEY`, a comma-separated `GROQ_API_KEYS` list or numbered keys. The NVIDIA adapter uses the OpenAI SDK with the configured HTTPS `NVIDIA_BASE_URL` and model `nvidia/nemotron-3-ultra-550b-a55b` by default. Treat any endpoint override as a trusted recipient of credentials and prompt data.

- For a synthetic trial, keep `NVIDIA_ACCESS_MODE=trial`, set `NVIDIA_API_KEY` privately and use the benchmark below. Trial mode rejects interview traffic, including fallback calls.
- For an authorized deployment, review provider terms and candidate data handling first. Set `LLM_PROVIDER=nvidia` and `NVIDIA_ACCESS_MODE=approved` only after obtaining authorization. The switch is a local configuration assertion.
- To keep live questions and follow-ups on Groq while using Nemotron for repository analysis and final reports, keep `LLM_PROVIDER=groq` and set `LLM_REVIEW_PROVIDER=nvidia` with approved access. This sends repository and resume excerpts to both providers and answer excerpts to the review provider. With adaptive follow-ups, Groq also receives answer excerpts. Leave the override empty to use one provider throughout. Readiness checks both configured providers. A trial key is only suitable for the synthetic evaluation.
- Fallback is disabled by default. To allow the last retry after transient failure to use another approved provider, set `LLM_FALLBACK_ENABLED=true`, select a different `LLM_FALLBACK_PROVIDER` and provision its credentials. Review data sharing with both providers.
- Personal details and project excerpts are filtered and bounded before inference. This is best-effort minimization. Text can still identify people or contain confidential information. Submit only material permitted for the configured providers. Use a least-privilege GitHub token for public files if needed.

NVIDIA thinking is controlled by the per-stage `LLM_REASONING_*` variables. Analysis and questions default to medium, repository work and reports to high, and refinement, follow-ups and repair to none. Only final content enters JSON parsing. Outputs must pass schema and consistency checks. The default three-attempt cap includes one possible repair. Input budgets use approximate token counts with headroom. Configure both per-million USD rates for estimates when the primary provider reports token usage. Use provider billing records for actual charges.

## Interview behavior

- The existing `POST /api/sessions` creates a session synchronously. The web app uses `POST /api/sessions/jobs` with a UUID `Idempotency-Key`. Reuse the same key for retries of that setup in the same browser. `GET /api/sessions/jobs/:key/events` streams progress. `GET /api/sessions/jobs/:key` provides a polling fallback.
- A background check runs every four seconds. Interrupted setup can resume once its lease expires, with up to three processing attempts. Keep `SESSION_REPORT_LEASE_MS` (120 seconds) above `LLM_WORKFLOW_TIMEOUT_MS` (90 seconds).
- Answer IDs are zero-based question indexes. Identical retries during an open interview return the saved answer. Conflicting submissions or answers during grading return 409. Reopen the interview to synchronize. Adaptive interviews can use alternating slots for follow-ups. If generation fails, the prepared question remains.
- A database lease coordinates report generation across workers. Retry an interrupted report after its lease expires. The service checks the answer revision before publishing a report. Incomplete grading leaves answers available for retry.
- The review rubric allocates 40 points for correctness, 30 for relevance, 20 for reasoning and 10 for testing or examples. A missing breakdown stays absent. `GET /api/progress` returns summaries for the browser’s six most recent completed sessions. The chart tracks answer detail separately from scores.

## Verification

Run `npm test` and `npm run build`. Tests use mock provider responses and disable automatic MongoDB downloads. Without `MONGOMS_SYSTEM_BINARY`, the standalone database suite is skipped. For full coverage, supply the path to a local `mongod` executable and its version. For example, in PowerShell with MongoDB 8.0.12 on PATH, run the following commands.

```powershell
$env:MONGOMS_SYSTEM_BINARY = (Get-Command mongod).Source
$env:MONGOMS_VERSION = '8.0.12'
npm test
npm run build
```

The integration suite starts its own disposable MongoDB instance. The offline benchmark exercises six synthetic answer sets with deterministic responses.

```sh
npm run benchmark --prefix backend
```

To compare live models, configure both keys locally and run the following command. It uses fixed synthetic repository data, a follow-up and a report with one sound answer, a false claim about a discarded order and a limited measurement. Each model generates its own setup questions. Both grade identical question and answer pairs. The comparison pins each provider and bypasses cross-provider fallback. It sends synthetic data externally, consumes quota and may incur costs.

```sh
npm run benchmark --prefix backend -- compare --quick
```

Remove `--quick` for all six reports. To evaluate one provider, use either command below. You can append `--quick` to either one.

```sh
npm run benchmark --prefix backend -- nvidia
npm run benchmark --prefix backend -- groq
```

Use `elapsedMs` to compare total wait times including retries. The individual inference metrics cover only calls that returned parseable content. Check whether feedback spots the false claim and how often quotes match. The score order can highlight mistakes for manual review. It cannot establish grading quality on its own. Repeat a small sample to check variance before enabling a model. Offline fixtures check the pipeline. They cannot establish a model’s grading quality.
