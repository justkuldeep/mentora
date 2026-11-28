# Mentora — BUILD THIS TO LEARN THAT

> **Guiding Principle:** *Build something to learn something.*

**Mentora** is a full-stack AI-powered project-based learning platform implementing all **12 major project modules** and the complete adaptive learning workflow:
`Profile → Goal & Knowledge Assessment → AI Roadmap → Project Recommendation → Guided Project Learning → Assessment & Feedback → Progress Tracking → Adaptive Next Steps`

> **Don't just learn a technology. Build something with it.**

An AI-powered, project-based learning platform that converts a learner's goal, existing knowledge, skill level, and daily time budget into a personalized, progressive, hands-on project roadmap—complete with milestone-driven workspaces, an interactive **Monaco Sandbox Coding Environment** (Python, JavaScript, C++, Java), vector-retrieved official documentation, a contextual Socratic AI Project Mentor, progress analytics, and adaptive recommendations.

---

## Architecture Overview

The platform is cleanly modularized into four independently maintainable services:

```text
build-this-to-learn-that/
├── frontend/          # React 18 + Vite + Tailwind CSS + Monaco Editor + Framer Motion + Recharts
├── backend/           # Node.js + Express + Mongoose (11 MongoDB collections) + JWT + Zod
├── ai-service/        # Python + FastAPI + LangGraph + LangChain (Google Gemini) + TF-IDF Vector Search
└── sandbox-service/   # Python + FastAPI Dedicated Isolated Multi-Language Code Execution Sandbox
```

### Data Flow

1. **Frontend (Port 5173)** proxies all `/api/*` requests to the **Backend Express API (Port 5000)**. Inside each Project Workspace (`/workspace/:id`), learners can switch to the **Code Sandbox** tab with a locally bundled Monaco Editor, language switcher (`JavaScript`, `Python`, `C++`, `Java`), project-specific starter templates, resizable terminal output & `stdin` panel, persistent save/reset, and inline AI code explanation & debugging.
2. **Backend (Port 5000)** enforces JWT authentication, Zod request validation, per-user execution rate-limiting, user-data isolation across **11 MongoDB collections** (`Users`, `UserSkills`, `LearningGoals`, `Roadmaps`, `Projects`, `ProjectMilestones`, `LearningResources`, `UserProgress`, `AIConversations`, `Achievements`, `CodeWorkspaces`), streak/achievement progression, and orchestrates both the AI service and the isolated Code Sandbox service. Untrusted user code is **never** executed on the Express application server.
3. **AI Service (Port 8001)** runs stateful **LangGraph** workflows with strict **Pydantic v2** schemas across 7 modular components:
   1. Goal Analyzer (`app/agents/goal_analyzer.py`)
   2. Skill Gap Analyzer (`app/agents/skill_gap_analyzer.py`)
   3. Project Recommendation Engine (`app/agents/project_recommender.py`)
   4. Roadmap Generator (`app/agents/roadmap_generator.py` + `app/workflows/roadmap_graph.py`)
   5. Learning Resource Retriever (`app/agents/resource_retriever.py` + `app/vectorstore/resource_store.py`)
   6. Contextual Socratic Project Mentor (`app/agents/project_mentor.py` + `app/workflows/mentor_graph.py`) — including multi-language code explanation, error debugging, and code review
   7. Progress-Based Adaptive Recommendation Engine (`app/agents/adaptive_recommender.py`)
4. **Code Sandbox Service (Port 8002)** runs untrusted Python, JavaScript (Node.js), C++ (`g++`), and Java (`javac`/`java`) code in ephemeral `0700` temp workspaces inside Linux user + network namespaces (`unshare --user --net`, blocking loopback/external network access), stripped environment variables, strict memory/CPU/file-size `rlimit` caps, and hard process-group timeout termination. It also supports optional external Judge0 (`JUDGE0_API_URL`) or Piston (`PISTON_API_URL`) providers via environment configuration.

---

## Transparent AI & Database Modes

- **Live LLM Mode vs. Local Development AI Mode**:
  - Set `GEMINI_API_KEY` (Google Gemini API, default model `gemini-2.5-flash`) or `ANTHROPIC_API_KEY` in `ai-service/.env` to run live external LLM structured outputs.
  - When no external API key is configured, the AI service transparently runs in **Local Development AI Mode** (`ai_mode: "dev_fallback"`), displaying an honest badge in the UI and never pretending fallback responses come from an external LLM.
- **External MongoDB vs. Embedded Dev MongoDB**:
  - Set `MONGODB_URI` in `backend/.env` to connect to MongoDB Atlas or a local `mongod`.
  - When `MONGODB_URI` is left blank in development, the backend automatically starts an embedded MongoDB 7.0 instance and persists snapshots to `backend/data/dev-mongodb-snapshot.ejson`.

---

## Running Locally

### 1. AI Service (Python + FastAPI + Google Gemini)

```bash
cd ai-service
pip install -r requirements.txt
cp .env.example .env   # Optional: add GEMINI_API_KEY (or ANTHROPIC_API_KEY)
uvicorn app.main:app --host 0.0.0.0 --port 8001
```

### 2. Code Sandbox Service (Isolated Runner)

```bash
cd sandbox-service
pip install -r requirements.txt
cp .env.example .env   # Optional: configure Judge0/Piston or tune limits
uvicorn app.main:app --host 0.0.0.0 --port 8002
```

### 3. Backend API (Node.js + Express + MongoDB)

```bash
cd backend
npm install
cp .env.example .env   # Optional: set MONGODB_URI, JWT_SECRET, SANDBOX_SERVICE_URL
npm start
```

### 4. Frontend (React + Vite + Monaco Editor)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. You can sign up for a new account (which launches the 4-step Onboarding Wizard) or click **Explore Live Demo Workspace** on the landing/login page to sign into a pre-seeded real MongoDB learner account.
