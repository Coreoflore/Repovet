# ◈ Repovet — AI-Powered Technical Interview Prep Platform

<div align="center">

  ![Repovet Banner](frontend/public/og-image.jpg)

  ### **"Ace your technical interview. Turn your projects into practice."**

  [![License: MIT](https://img.shields.io/badge/License-MIT-cyan.svg)](https://opensource.org/licenses/MIT)
  [![Stack: React + Vite](https://img.shields.io/badge/Frontend-React%20%7C%20Vite-61DAFB.svg)](https://vitejs.dev/)
  [![Backend: Node.js + Express](https://img.shields.io/badge/Backend-Node.js%20%7C%20Express-68A063.svg)](https://nodejs.org/)
  [![Database: MongoDB Atlas](https://img.shields.io/badge/Database-MongoDB%20Atlas-47A248.svg)](https://www.mongodb.com/atlas)

  [Practice flow](#practice-flow) • [Run locally](#run-locally) • [Operations](backend/OPERATIONS.md)

</div>

---

Team Cadence built Repovet for students and early-career developers preparing for placements. Bring a project from your resume and practice explaining your decisions, trade-offs and results.

## Practice flow

1. Try the browser-only warm-up or open `/report/sample` to see a fictional interview.
2. For a personal session, review the text from a PDF or DOCX resume, specify a role and choose 3–10 questions. You can add up to five public GitHub repositories. Repovet samples selected files and records gaps in coverage.
3. Answer in rich text or Markdown. Adaptive mode can replace an upcoming question with a follow-up while keeping your chosen session length.
4. Review each answer, the evidence behind the feedback and practice steps. Print the full report or revisit recent sessions in the same browser. Scores apply to individual answers. They do not predict hiring outcomes.

## Run locally

Use Node.js 22.16 or later, npm, a development MongoDB database and a model provider key. Node.js 24 was used for testing. Run these commands from the repository root.

```sh
npm ci --prefix backend
npm ci --prefix frontend
```

On a fresh install, copy [backend/.env.example](backend/.env.example) to `backend/.env`. Set `MONGODB_URI` and `GROQ_API_KEY` for the default provider. Keep existing secrets private. Start the API and the web app in separate terminals.

```sh
npm run dev --prefix backend
npm run dev --prefix frontend
```

Open [localhost:5173](http://localhost:5173). Vite proxies `/api` to the backend, which defaults to port 5000. The sample report and warm-up work without provider credentials.

## Verify and deploy

Run `npm test` and `npm run build` at the root. The standalone MongoDB test needs a local `mongod` binary. See the [operations guide](backend/OPERATIONS.md) for full test setup, provider selection, production configuration and data retention.

**Upgrading an existing installation?** Sessions are now linked to the browser that created them. Read the [legacy recovery procedure](backend/OPERATIONS.md#recover-an-older-session) before switching traffic. A session URL alone no longer grants access.

---

<div align="center">

  **Made with ❤️ by Team Cadence**

</div>
