# Repovet

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Students and early-career developers preparing for placement interviews. They have a project on their resume and need to explain what they contributed, why they chose an approach, and how they know it worked. Some can share public code. Others have only a resume.

## Product Purpose

Help a candidate rehearse the moment an interviewer picks a project from their resume and asks how it works. A useful session ends with a specific example the candidate can explain more clearly on the next attempt.

## Positioning

Repovet builds a practice interview for a target role from the candidate's resume and, when provided, selected files and metadata from public GitHub repositories. The report connects feedback to individual answers and supporting evidence. A placement candidate should be able to trace a project claim through a question to a concrete way to improve their answer.

## Operating Context

1. Choose a readable PDF or DOCX resume up to 10 MB. Enter or select a target role, optionally add up to five public GitHub repository links, and choose 3–10 questions. The default is six.
2. Upload the resume for extraction. Review the text or replace the file before confirming session creation. The preview shows up to 5,000 characters. The full extracted text goes into the session request.
3. Read or listen to one question at a time. Write in rich text or Markdown. Preview the answer, then submit it to advance. The same browser can reopen a session URL at the first unanswered question. Optional adaptive follow-ups use existing question slots.
4. Review the recommendation, strengths, gaps, next steps, individual answers and supporting evidence. Select a score to see the question, response and feedback together. Check off practice steps, print all sections, reopen recent reports, start another session or delete session data.
5. Contact the team by form or follow the community link.

## Optional warm-up

Before sharing a resume, a candidate can try four checkout questions about the browser, API, application logic and database. Opening the warm-up from a particular layer selects its question. Candidates can write an answer, compare it with a worked example, revise it and consider a follow-up. Answers stay in memory on the landing page and clear on reload or when leaving that page. Warm-ups never call the interview API, assign scores or create report history.

The sample report at `/report/sample` uses a fictional checkout interview. It never contacts the API or adds to recent reports. Its checklist resets when the candidate leaves. For a completed interview, this browser remembers checked step numbers by session. Deleting the session also removes its local checklist.

## Capabilities and Constraints

- Keep the React, Vite and Tailwind frontend. Preserve the existing routes, session flow, payloads and API helpers in `frontend/src/services/api.js`.
- Keep `/` for setup and recent reports with `/#setup` and `/#reports` linking to their respective sections, `/interview/:sessionId` for practice, `/report/:sessionId` for results and `/contact` for messages. Preserve the missing-page fallback.
- Support custom roles as well as the role suggestions. GitHub is optional. Do not imply that a repository was inspected in a resume-only session or that every source file is read.
- Preserve Markdown, code preview, browser speech controls where supported, question progress, per-question drafts, resume review, exit confirmation and the completed-session redirect.
- The warm-up and interviews share one editor. Drafts and submissions use Markdown strings. The preview and report can add structure to plain answers for reading. Keep the original available for comparison and preserve the submitted text for scoring and quotations.
- The upload endpoint extracts text in memory. Creating a session stores resume text on the server. The browser can cache drafts and the six most recent report entries. Reopening a report fetches the session. Explain deletion scope and only report a successful save or deletion when confirmed.
- An incomplete analysis must never count against the candidate. Validate one scored review per answer before completing a session. For an older incomplete report, show saved responses and offer a retry. Preserve the previous report until regeneration succeeds.
- The report contains a recommended level, counts of substantive and answered responses, and individual answer scores out of 100. New reviews break scores down by technical accuracy, relevance, reasoning, and testing and examples. The recent-session chart compares how many answers included detail. Keep those meanings distinct. There is no overall readiness score, placement probability or hiring decision.
- Keep both candidate feedback and evidence review. Preserve source labels and quotes when available. Treat missing evidence as a limitation of this session.

## Brand Commitments

Use the Repovet name and credit Team Cadence. Write like an engineer helping a junior colleague prepare. Address the candidate as “you.” Ask about a decision, a constraint or an outcome. Explain what happens to a resume before upload. Avoid predictions about interview questions, guarantees of placement, and invented progress or timing.

## Evidence on Hand

- `README.md` describes the intended practice loop. For input limits and report fields, the current form, routes and normalized report are authoritative.
- `frontend/src/components/OnboardingForm.jsx`, `InterviewChat.jsx`, `ReportView.jsx` and `SessionHistory.jsx` show the user flows. `backend/routes/api.js`, `backend/services/sessionService.js` and `backend/services/llm/schemas.js` define the session and report contracts.
- `frontend/public/favicon.jpg` and `frontend/public/og-image.jpg` are the existing brand assets. Label any illustrative question or answer as an example. The landing mockup is not measured user data.

## Product Principles

- Show the connection between the resume, the project and the question before asking for a file.
- Make the smallest valid session clear. A resume and role are enough with the default length.
- Keep the question and the candidate's work in view. Let them recover from a failed request without repeating completed work.
- Make feedback teachable. Pair a finding with evidence and an action the candidate can rehearse.

## Accessibility & Inclusion

Support keyboard-only use from upload through report review, visible focus, named controls, announced status changes, field-specific errors and reduced motion. Keep instructions readable without relying on color or audio. Test long roles, filenames, code and quotes from 375 px through 1440 px. Confine horizontal scrolling to code when needed.
