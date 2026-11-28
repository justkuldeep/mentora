"""Structured multi-domain project knowledge base and dynamic synthesizer.

Used to ground LLM prompts and power the transparent Local Development AI Mode
when no external LLM API key is configured.
"""

import re
from typing import Dict, List, Tuple


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "project"


def format_duration(hours: int, hours_per_day: float) -> str:
    days = max(1, round(hours / max(0.5, hours_per_day)))
    if days <= 1:
        return f"~{hours} hrs (1 day)"
    if days <= 10:
        return f"~{hours} hrs ({days} days)"
    weeks = max(1, round(days / 7, 1))
    return f"~{hours} hrs ({weeks:g} weeks)"


def _make_tasks(project_slug: str, idx: int, items: List[str]) -> List[dict]:
    return [
        {"id": f"{project_slug}-m{idx}-t{t_idx}", "text": text, "completed": False}
        for t_idx, text in enumerate(items, start=1)
    ]


def build_milestones_for_project(project: dict) -> List[dict]:
    """Return 5-7 detailed, actionable milestones for a project."""
    if project.get("custom_milestones"):
        result = []
        for idx, m in enumerate(project["custom_milestones"], start=1):
            result.append(
                {
                    "order_index": idx,
                    "title": m["title"],
                    "explanation": m["explanation"],
                    "learning_objectives": m["learning_objectives"],
                    "tasks": _make_tasks(project["slug"], idx, m["tasks"]),
                    "code_hint": m["code_hint"],
                    "expected_outcome": m["expected_outcome"],
                }
            )
        return result

    title = project["title"]
    slug = project["slug"]
    techs = project.get("technologies", ["Core Stack"])
    primary_tech = techs[0] if techs else "Core Stack"
    secondary_tech = techs[1] if len(techs) > 1 else primary_tech

    templates = [
        {
            "title": "Requirements, Architecture & Project Setup",
            "explanation": f"Translate the user story for {title} into clear functional requirements, folder structure, and data flow before writing feature code.",
            "learning_objectives": [
                f"Decompose {title} into clean modular components",
                f"Initialize a reproducible {primary_tech} workspace with version control",
                "Define core data contracts and edge cases upfront",
            ],
            "tasks": [
                "Write a 1-page feature spec listing user flows and edge cases",
                f"Scaffold the {primary_tech} repository and configure linting/formatting",
                "Sketch the data schema and component/API boundaries",
            ],
            "code_hint": "Start by modeling your core entity shape in a dedicated types/schema file so every layer speaks the same language.",
            "expected_outcome": f"A clean, version-controlled starter repo for {title} with clear architecture notes and verified local dev setup.",
        },
        {
            "title": f"Core Domain Model & Primary {primary_tech} Implementation",
            "explanation": f"Build the vertical slice that delivers the main value of {title}. Focus on clean state transitions and readable code over premature optimization.",
            "learning_objectives": [
                f"Implement the core logic using {primary_tech}",
                "Separate pure business logic from I/O or UI rendering",
                "Verify happy-path behavior end to end",
            ],
            "tasks": [
                "Implement the primary create/read workflow for the core domain entity",
                "Connect state updates cleanly without mutating shared objects directly",
                "Add clear feedback states for loading and empty conditions",
            ],
            "code_hint": "Keep each function single-purpose. If a function parses input, validates rules, and renders output all at once, split it into three testable units.",
            "expected_outcome": f"A working vertical slice of {title} where the primary user action executes end-to-end.",
        },
        {
            "title": f"Interactive Features, State & {secondary_tech} Integration",
            "explanation": f"Expand {title} with full CRUD, filtering/querying, validation, and {secondary_tech} integration so it behaves like a real product.",
            "learning_objectives": [
                f"Integrate {secondary_tech} cleanly into the core workflow",
                "Validate malformed inputs and handle async failures gracefully",
                "Ensure state stays synchronized across views or requests",
            ],
            "tasks": [
                "Implement update, delete, and search/filter interactions",
                f"Wire persistence or service calls with {secondary_tech}",
                "Handle invalid inputs, network timeouts, and error banners gracefully",
            ],
            "code_hint": "Always handle the failure branch right after writing the success branch—ask what happens if the request returns 400, 404, or times out.",
            "expected_outcome": f"Complete interactive workflows in {title} backed by resilient validation and {secondary_tech} integration.",
        },
        {
            "title": "Edge Cases, Performance & Code Quality Refinement",
            "explanation": f"Harden {title} against real-world edge cases, eliminate duplicated logic, and verify responsiveness and performance under realistic inputs.",
            "learning_objectives": [
                "Identify and fix race conditions, boundary bugs, and UX rough edges",
                "Write targeted unit/integration checks for critical paths",
                "Refactor duplicated logic into reusable modules",
            ],
            "tasks": [
                "Test empty states, huge payloads, duplicate submissions, and rapid clicks",
                "Write automated checks covering core business rules and edge cases",
                "Audit accessibility, responsiveness, or API response latencies",
            ],
            "code_hint": "Try breaking your own app on purpose: refresh mid-action, submit empty strings, disconnect the network, and inspect console/server logs.",
            "expected_outcome": f"A hardened, well-structured codebase for {title} passing automated checks with zero unhandled errors.",
        },
        {
            "title": "Documentation, Deployment & Portfolio Showcase",
            "explanation": f"Ship {title} so another developer or user can run it in minutes, and document the engineering decisions you made along the way.",
            "learning_objectives": [
                "Configure environment variables cleanly without committing secrets",
                "Package and deploy the working application",
                "Articulate architectural trade-offs and lessons learned",
            ],
            "tasks": [
                "Add a clear README with setup instructions, architecture diagram, and screenshots",
                "Verify `.env.example` covers all required config keys",
                "Deploy a live demo or container image and test the production build",
            ],
            "code_hint": "Pretend you are cloning your repo on a brand-new laptop—follow your own README step by step to catch missing setup details.",
            "expected_outcome": f"A deployed, portfolio-ready {title} with clear documentation demonstrating practical mastery.",
        },
    ]

    result = []
    for idx, m in enumerate(templates, start=1):
        result.append(
            {
                "order_index": idx,
                "title": m["title"],
                "explanation": m["explanation"],
                "learning_objectives": m["learning_objectives"],
                "tasks": _make_tasks(slug, idx, m["tasks"]),
                "code_hint": m["code_hint"],
                "expected_outcome": m["expected_outcome"],
            }
        )
    return result


DOMAIN_CATALOG: Dict[str, dict] = {
    "fullstack": {
        "domain_name": "Full Stack Web Development",
        "keywords": ["full stack", "fullstack", "web dev", "mern", "web development", "saas", "website", "web app"],
        "core_skills": [
            "HTML", "CSS", "JavaScript", "Git", "React", "REST APIs",
            "Node.js", "Express", "MongoDB", "Authentication", "WebSockets", "Deployment"
        ],
        "levels": [
            {"level_number": 1, "name": "LEVEL 1 — FOUNDATIONS", "theme": "Web Fundamentals & Interactive DOM", "description": "Master semantic markup, responsive layouts, and interactive client-side logic by shipping clean browser apps."},
            {"level_number": 2, "name": "LEVEL 2 — FRONTEND DEVELOPMENT", "theme": "Component Architecture & External APIs", "description": "Build reactive UI architectures with React, asynchronous API integration, and structured client state."},
            {"level_number": 3, "name": "LEVEL 3 — BACKEND DEVELOPMENT", "theme": "REST APIs, Databases & Security", "description": "Design persistent data models, clean Express REST services, and production-grade JWT authentication."},
            {"level_number": 4, "name": "LEVEL 4 — FULL STACK DEVELOPMENT", "theme": "End-to-End Multi-User Applications", "description": "Connect React frontends with secure Node.js + MongoDB backends, role permissions, and complex workflows."},
            {"level_number": 5, "name": "LEVEL 5 — ADVANCED", "theme": "Real-Time Systems & Scalable SaaS", "description": "Engineer WebSocket real-time experiences, multi-tenant architectures, caching, and production deployments."},
        ],
        "projects": [
            {
                "level_number": 1,
                "title": "Personal Portfolio Website",
                "slug": "personal-portfolio-website",
                "description": "Design and build a responsive developer portfolio featuring project showcases, dark/light theming, and an accessible contact section.",
                "overview": "You will build a crisp, multi-section developer portfolio from scratch using semantic HTML5, modern CSS Grid/Flexbox, and vanilla JavaScript interactivity.",
                "why_build_this": "Before reaching for heavy frameworks, shipping a polished responsive site builds lasting intuition for layout systems, accessibility, and browser fundamentals.",
                "difficulty": "beginner",
                "estimated_hours": 8,
                "skills_required": ["HTML", "CSS", "Responsive Design"],
                "technologies": ["HTML5", "CSS3", "JavaScript", "Git"],
                "learning_outcomes": [
                    "Structure accessible pages with semantic HTML landmarks",
                    "Build fluid responsive layouts with CSS Grid and Flexbox",
                    "Implement smooth navigation, mobile menus, and CSS custom property theming",
                ],
                "prerequisites": ["Basic familiarity with a code editor and web browser"],
                "project_objectives": [
                    "Create hero, projects gallery, skills matrix, and contact sections",
                    "Ensure full responsiveness across mobile, tablet, and desktop",
                    "Add theme persistence and client-side contact form validation",
                ],
                "expected_final_outcome": "A fast, accessible, responsive portfolio website live on the web with clean Lighthouse scores.",
                "depends_on_slugs": [],
                "custom_milestones": [
                    {
                        "title": "Information Architecture & Semantic HTML Skeleton",
                        "explanation": "Map out the sections visitors care about and author clean semantic HTML5 without relying on generic div soup.",
                        "learning_objectives": ["Use header, main, nav, section, article, and footer properly", "Structure heading hierarchy cleanly for accessibility"],
                        "tasks": ["Sketch wireframe sections for mobile and desktop", "Create index.html with semantic landmarks and meta tags", "Add accessible alt text and keyboard-focusable navigation links"],
                        "code_hint": "Validate your heading order (h1 -> h2 -> h3) and try tabbing through the entire page with only your keyboard.",
                        "expected_outcome": "A readable, accessible HTML document that makes sense even with CSS disabled.",
                    },
                    {
                        "title": "Responsive Layout System with CSS Grid & Flexbox",
                        "explanation": "Style the portfolio using CSS custom properties (design tokens), Flexbox navbars, and an auto-fitting CSS Grid for project cards.",
                        "learning_objectives": ["Define color and spacing tokens with CSS variables", "Combine Flexbox for 1D bars and Grid for 2D card galleries"],
                        "tasks": ["Define typography scale and color tokens in :root", "Build a responsive sticky navigation bar", "Create a CSS Grid project gallery using repeat(auto-fit, minmax(280px, 1fr))"],
                        "code_hint": "Use clamp() for fluid headings like font-size: clamp(2rem, 5vw, 3.5rem) so typography scales smoothly without dozens of breakpoints.",
                        "expected_outcome": "A clean visual layout that adapts seamlessly from 360px phones to 1440px monitors.",
                    },
                    {
                        "title": "Interactive Theme Toggle, Filtering & Form Validation",
                        "explanation": "Add lightweight JavaScript interactions: light/dark theme toggle saved in localStorage, project category filters, and accessible contact validation.",
                        "learning_objectives": ["Manipulate DOM attributes cleanly via event listeners", "Persist user UI preferences in localStorage"],
                        "tasks": ["Implement dark/light toggle using data-theme attribute and localStorage", "Add filter buttons to show All / Frontend / Backend projects", "Validate contact form fields with inline error messages"],
                        "code_hint": "Use event delegation on the filter container instead of attaching separate listeners to every single button.",
                        "expected_outcome": "Responsive interactive controls that feel snappy and survive page refreshes.",
                    },
                    {
                        "title": "Polish, Accessibility Audit & Deployment",
                        "explanation": "Verify contrast ratios, optimize images, test mobile drawer behavior, and ship to GitHub Pages / Vercel / Netlify.",
                        "learning_objectives": ["Run browser DevTools Lighthouse audits", "Publish static web builds via Git"],
                        "tasks": ["Audit contrast and keyboard navigation across both themes", "Compress images and add proper meta/OpenGraph tags", "Deploy live and verify on a real phone screen"],
                        "code_hint": "Check DevTools -> Lighthouse in an incognito window to get unbiased performance and accessibility scores.",
                        "expected_outcome": "A live, shareable portfolio scoring 90+ across Performance and Accessibility.",
                    },
                ],
            },
            {
                "level_number": 1,
                "title": "Interactive To-Do Application",
                "slug": "interactive-todo-application",
                "description": "Build a full-featured task manager with priorities, inline editing, filtering, search, and browser persistence.",
                "overview": "Create a stateful browser application where users add, edit, complete, prioritize, filter, and persist tasks across sessions using structured JavaScript state.",
                "why_build_this": "A well-engineered To-Do app teaches the single most important frontend mental model: UI as a pure function of state.",
                "difficulty": "beginner",
                "estimated_hours": 10,
                "skills_required": ["HTML", "CSS", "JavaScript", "DOM Manipulation"],
                "technologies": ["HTML5", "CSS3", "JavaScript ES6+", "localStorage"],
                "learning_outcomes": [
                    "Model application state cleanly as structured arrays of objects",
                    "Implement full CRUD operations (Create, Read, Update, Delete) in the DOM",
                    "Persist and hydrate JSON state reliably with localStorage",
                    "Combine multi-criteria search and status filtering",
                ],
                "prerequisites": ["HTML & CSS layout basics", "JavaScript arrays, objects, and functions"],
                "project_objectives": [
                    "Create, edit inline, toggle completion, and delete tasks",
                    "Filter by All / Active / Completed plus live keyword search",
                    "Persist tasks automatically in localStorage with safe JSON parsing",
                ],
                "expected_final_outcome": "A polished, keyboard-friendly task manager backed by clean state architecture.",
                "depends_on_slugs": ["personal-portfolio-website"],
                "custom_milestones": [
                    {
                        "title": "Understand Requirements & Design Task Data Model",
                        "explanation": "Define every field a task needs (id, title, completed, priority, createdAt) and design the UI wireframe before coding.",
                        "learning_objectives": ["Design a normalized client-side state shape", "Plan UI states including empty list and zero search matches"],
                        "tasks": ["Define the Task schema and initial state object", "Design the task input bar, filter tabs, and task list layout", "Set up project files with modular JS structure"],
                        "code_hint": "Use crypto.randomUUID() for stable unique task IDs instead of array indices, which break as soon as you filter or delete items.",
                        "expected_outcome": "A clean layout and clear data model separating stored tasks from active filter state.",
                    },
                    {
                        "title": "Implement Task Creation & State-Driven Rendering",
                        "explanation": "Wire form submission so adding a task updates a single source-of-truth array and triggers a deterministic render function.",
                        "learning_objectives": ["Separate state mutation from DOM rendering", "Prevent XSS by using textContent instead of raw innerHTML"],
                        "tasks": ["Handle form submit with empty-input trimming and validation", "Write a renderTasks() function driven purely by state", "Display live remaining task counter"],
                        "code_hint": "Never insert user-typed strings with innerHTML—create elements or set .textContent so special characters like <script> cannot execute.",
                        "expected_outcome": "Users can add tasks via Enter key or button and immediately see them rendered cleanly.",
                    },
                    {
                        "title": "Implement Task Editing, Completion & Deletion",
                        "explanation": "Add interactive completion toggles, inline title editing (Enter to save, Escape to cancel), and task deletion using event delegation.",
                        "learning_objectives": ["Use event delegation with data-id attributes", "Update and remove array items immutably with map() and filter()"],
                        "tasks": ["Implement checkbox completion toggle with visual strikethrough", "Add inline edit mode supporting Enter and Escape keys", "Implement single-task delete and 'Clear Completed' action"],
                        "code_hint": "Attach one click listener to the <ul> container and locate the clicked task via e.target.closest('[data-task-id]').",
                        "expected_outcome": "Full interactive CRUD working cleanly without stale event listeners.",
                    },
                    {
                        "title": "Add localStorage Persistence & Resilient Hydration",
                        "explanation": "Synchronize state changes to localStorage and load saved tasks on startup with try/catch protection against corrupted storage.",
                        "learning_objectives": ["Serialize and deserialize state with JSON.stringify/parse", "Guard startup code against invalid storage payloads"],
                        "tasks": ["Create loadTasks() and saveTasks() utility functions", "Call saveTasks() whenever tasks change", "Test reload persistence and malformed JSON fallback"],
                        "code_hint": "Wrap JSON.parse in try/catch and verify Array.isArray(parsed) so corrupted localStorage never crashes your app.",
                        "expected_outcome": "Tasks persist seamlessly across browser reloads.",
                    },
                    {
                        "title": "Implement Filtering, Live Search & Deployment",
                        "explanation": "Derive the visible task list dynamically from filter status + search query without mutating the underlying tasks array.",
                        "learning_objectives": ["Compute derived state cleanly instead of duplicating arrays", "Test keyboard accessibility and deploy the final app"],
                        "tasks": ["Add All / Active / Completed filter pills with active styling", "Add live case-insensitive search input", "Test edge cases and publish to a live URL"],
                        "code_hint": "Keep `tasks` intact and compute `const visibleTasks = tasks.filter(...)` inside render so switching filters never loses tasks.",
                        "expected_outcome": "A fast, reliable, deployed To-Do application ready for your portfolio.",
                    },
                ],
            },
            {
                "level_number": 2,
                "title": "Weather Dashboard",
                "slug": "weather-dashboard",
                "description": "Build a React weather dashboard consuming live meteorological APIs with multi-day forecasts, saved cities, and error resilience.",
                "overview": "Transition from vanilla JS to React by building a real-time Weather Dashboard with city search, current conditions, 5-day forecast cards, unit switching (°C/°F), and geolocation.",
                "why_build_this": "Integrating external APIs inside React teaches asynchronous data fetching, loading/error states, custom hooks, and component composition.",
                "difficulty": "beginner",
                "estimated_hours": 14,
                "skills_required": ["JavaScript", "React", "Fetch API", "Async/Await"],
                "technologies": ["React", "Vite", "Tailwind CSS", "Fetch API", "Open-Meteo API"],
                "learning_outcomes": [
                    "Structure reusable React components with clean prop contracts",
                    "Manage async API calls with loading, error, and abort handling",
                    "Extract reusable data-fetching logic into custom React hooks",
                ],
                "prerequisites": ["JavaScript ES6+ and Promises/async-await", "Basic DOM & state concepts"],
                "project_objectives": [
                    "Search any city via geocoding API and display real-time conditions",
                    "Render hourly and 5-day forecast cards with °C/°F toggle",
                    "Save favorite cities and handle offline/invalid-city errors cleanly",
                ],
                "expected_final_outcome": "A responsive React dashboard powered by real live weather APIs with zero unhandled promise rejections.",
                "depends_on_slugs": ["interactive-todo-application"],
            },
            {
                "level_number": 2,
                "title": "Expense Tracker",
                "slug": "expense-tracker",
                "description": "Create an interactive personal finance tracker with categories, monthly budgets, analytics charts, and CSV export.",
                "overview": "Engineer a rich React application with structured state (Context + useReducer), transaction filtering, budget threshold alerts, interactive spending charts, and CSV export.",
                "why_build_this": "Financial UIs force you to think carefully about derived calculations, reducer state transitions, form validation, and clear data visualization.",
                "difficulty": "intermediate",
                "estimated_hours": 18,
                "skills_required": ["React", "State Management", "Data Visualization"],
                "technologies": ["React", "Tailwind CSS", "Recharts", "useReducer", "localStorage"],
                "learning_outcomes": [
                    "Architect scalable client state with Context and useReducer",
                    "Compute accurate aggregates, category breakdowns, and monthly trends",
                    "Visualize live state using interactive charts and export CSV files",
                ],
                "prerequisites": ["React components, hooks, and props", "Array reduce/filter/map fluency"],
                "project_objectives": [
                    "Add, edit, and categorize income and expense transactions",
                    "Display net balance, category breakdown pie/bar charts, and budget bars",
                    "Support date-range filtering and 1-click CSV export",
                ],
                "expected_final_outcome": "A clean personal finance web app demonstrating advanced React state management and data visualization.",
                "depends_on_slugs": ["weather-dashboard"],
            },
            {
                "level_number": 3,
                "title": "REST API Application",
                "slug": "rest-api-application",
                "description": "Build a production-structured Node.js + Express + MongoDB REST API with pagination, validation, and centralized error handling.",
                "overview": "Step onto the server side by building a clean REST API (e.g., a Book/Bookmark or Issue Tracker API) with Mongoose models, Zod input validation, pagination, filtering, and automated endpoint tests.",
                "why_build_this": "Every full-stack engineer needs deep mastery of HTTP semantics, database indexing, input validation, and clean controller/service layering.",
                "difficulty": "intermediate",
                "estimated_hours": 20,
                "skills_required": ["Node.js", "Express", "MongoDB", "HTTP & REST"],
                "technologies": ["Node.js", "Express.js", "MongoDB", "Mongoose", "Zod"],
                "learning_outcomes": [
                    "Design RESTful resource routes with proper HTTP methods and status codes",
                    "Model persistent MongoDB schemas with validation and indexes",
                    "Implement pagination, sorting, filtering, and centralized error middleware",
                ],
                "prerequisites": ["JavaScript async/await", "Basic understanding of HTTP requests and JSON"],
                "project_objectives": [
                    "Expose full CRUD routes with strict request schema validation",
                    "Support query pagination (?page=1&limit=20), sorting, and search",
                    "Return consistent structured error responses and document endpoints",
                ],
                "expected_final_outcome": "A clean, documented Node.js + MongoDB REST API ready to power any web or mobile frontend.",
                "depends_on_slugs": ["expense-tracker"],
            },
            {
                "level_number": 3,
                "title": "Authentication System",
                "slug": "authentication-system",
                "description": "Implement a secure authentication & RBAC authorization system with bcrypt hashing, JWT access/refresh tokens, and protected routes.",
                "overview": "Build a reusable authentication service featuring registration, login, password hashing, JWT verification middleware, role-based access control, rate limiting, and secure account settings.",
                "why_build_this": "Authentication bugs are among the costliest mistakes in production software; building auth cleanly from fundamentals cements real security habits.",
                "difficulty": "intermediate",
                "estimated_hours": 18,
                "skills_required": ["Node.js", "Express", "MongoDB", "Security", "JWT"],
                "technologies": ["Node.js", "Express.js", "JWT", "bcryptjs", "MongoDB", "Helmet"],
                "learning_outcomes": [
                    "Hash and verify passwords safely with bcrypt salts",
                    "Implement stateless JWT auth middleware and token refresh rotation",
                    "Enforce role-based authorization and defend against brute-force attacks",
                ],
                "prerequisites": ["Express routing and middleware", "MongoDB CRUD operations"],
                "project_objectives": [
                    "Implement signup, login, current-user, password change, and logout flows",
                    "Protect private routes with reusable auth & role middleware",
                    "Add rate limiting, input sanitization, and security headers",
                ],
                "expected_final_outcome": "A hardened authentication backend module you can reuse across all future full-stack projects.",
                "depends_on_slugs": ["rest-api-application"],
            },
            {
                "level_number": 4,
                "title": "Blog Management Platform",
                "slug": "blog-management-platform",
                "description": "Build a full-stack Markdown publishing platform with author dashboards, drafts, tags, comments, and full-text search.",
                "overview": "Unite React, Express, MongoDB, and JWT authentication into a complete multi-user publishing platform supporting Markdown articles, draft/publish states, tags, bookmarks, and nested comments.",
                "why_build_this": "Connecting frontend auth context, protected routes, rich editors, and relational MongoDB collections bridges backend knowledge into true full-stack fluency.",
                "difficulty": "intermediate",
                "estimated_hours": 28,
                "skills_required": ["React", "Node.js", "Express", "MongoDB", "JWT Auth"],
                "technologies": ["React", "Tailwind CSS", "Node.js", "Express.js", "MongoDB", "JWT"],
                "learning_outcomes": [
                    "Connect a React SPA to an authenticated Express API with clean error/loading handling",
                    "Model multi-collection relationships (Users -> Posts -> Comments -> Tags)",
                    "Implement author ownership checks, slugs, and full-text article search",
                ],
                "prerequisites": ["React Router & state management", "REST APIs & JWT authentication"],
                "project_objectives": [
                    "Build public reading feed with tag filters and search",
                    "Create authenticated Markdown editor with draft/publish workflow",
                    "Implement comments, likes/bookmarks, and author profile pages",
                ],
                "expected_final_outcome": "A complete full-stack publishing platform with isolated user accounts and persistent MongoDB content.",
                "depends_on_slugs": ["authentication-system"],
            },
            {
                "level_number": 4,
                "title": "E-Commerce Application",
                "slug": "ecommerce-application",
                "description": "Engineer a full-stack online store with product catalog, faceted search, persistent cart, checkout pipeline, and admin inventory.",
                "overview": "Build an end-to-end e-commerce application handling product variants, stock validation, persistent shopping carts, order lifecycle state machines, and an admin management dashboard.",
                "why_build_this": "E-commerce introduces real transactional complexity: preventing overselling, validating server-side prices, and managing multi-step user journeys.",
                "difficulty": "advanced",
                "estimated_hours": 36,
                "skills_required": ["Full Stack Architecture", "Database Modeling", "State Sync", "RBAC"],
                "technologies": ["React", "Node.js", "Express.js", "MongoDB", "Stripe Test API", "Tailwind CSS"],
                "learning_outcomes": [
                    "Compute authoritative totals and verify inventory strictly on the server",
                    "Synchronize guest carts with authenticated user carts seamlessly",
                    "Build admin CRUD dashboards with role-protected endpoints and order analytics",
                ],
                "prerequisites": ["Full-stack CRUD & authentication", "MongoDB schema references"],
                "project_objectives": [
                    "Implement faceted catalog filtering, sorting, and product detail views",
                    "Build persistent cart, server-validated checkout, and order history",
                    "Create an admin dashboard for products, stock levels, and order statuses",
                ],
                "expected_final_outcome": "A realistic full-stack commerce application demonstrating transactional integrity and clean UX.",
                "depends_on_slugs": ["blog-management-platform"],
            },
            {
                "level_number": 5,
                "title": "Real-Time Chat Application",
                "slug": "real-time-chat-application",
                "description": "Build a Slack-style real-time messaging app with WebSocket channels, typing indicators, online presence, and message history.",
                "overview": "Go beyond request/response HTTP by engineering a real-time chat system using Socket.IO, authenticated WebSocket handshakes, persistent channels, live typing indicators, and unread counts.",
                "why_build_this": "Real-time bidirectional systems teach event-driven architecture, connection lifecycle handling, optimistic UI updates, and horizontal pub/sub scaling.",
                "difficulty": "advanced",
                "estimated_hours": 32,
                "skills_required": ["WebSockets", "Event-Driven Architecture", "Full Stack", "Auth"],
                "technologies": ["React", "Node.js", "Socket.IO", "MongoDB", "Redis", "JWT"],
                "learning_outcomes": [
                    "Authenticate WebSocket connections cleanly using JWT handshakes",
                    "Broadcast room events, presence updates, and typing indicators efficiently",
                    "Implement optimistic message sending with cursor-based pagination for history",
                ],
                "prerequisites": ["Full-stack web app experience", "Async event handling in Node.js"],
                "project_objectives": [
                    "Create public/private channels and direct messages with persisted history",
                    "Display real-time online presence, typing indicators, and unread badges",
                    "Handle reconnects gracefully without duplicate messages",
                ],
                "expected_final_outcome": "A responsive, low-latency real-time messaging platform with persistent MongoDB storage.",
                "depends_on_slugs": ["ecommerce-application"],
            },
            {
                "level_number": 5,
                "title": "Scalable Full-Stack SaaS Application",
                "slug": "scalable-fullstack-saas-application",
                "description": "Architect a multi-tenant SaaS workspace with team organizations, RBAC, usage metering, caching, background jobs, and Docker deployment.",
                "overview": "Cap off your full-stack mastery by building a multi-tenant SaaS product (such as a team project analytics or API monitoring tool) featuring workspaces, invitations, role permissions, Redis caching, rate limits, and containerized deployment.",
                "why_build_this": "Building a multi-tenant SaaS synthesizes every production engineering discipline: tenant isolation, billing/plan gating, observability, caching, and CI/CD.",
                "difficulty": "expert",
                "estimated_hours": 48,
                "skills_required": ["Multi-Tenancy", "System Design", "Caching", "Docker", "CI/CD"],
                "technologies": ["React", "TypeScript", "Node.js", "MongoDB", "Redis", "Docker", "GitHub Actions"],
                "learning_outcomes": [
                    "Enforce strict tenant data isolation across every database query and API route",
                    "Implement organization invites, fine-grained RBAC, and subscription plan quotas",
                    "Add Redis caching, structured logging, health checks, and Docker Compose deployment",
                ],
                "prerequisites": ["Multiple full-stack projects completed", "Auth, databases, and real-time basics"],
                "project_objectives": [
                    "Support multi-tenant workspaces with Owner/Admin/Member permissions",
                    "Add Redis caching, rate limiting, and audit logs for critical actions",
                    "Containerize services with Docker and configure automated CI checks",
                ],
                "expected_final_outcome": "A flagship production-grade multi-tenant SaaS portfolio centerpiece ready for real users.",
                "depends_on_slugs": ["real-time-chat-application"],
            },
        ],
    },
    "ai_ml": {
        "domain_name": "AI & LLM Engineering",
        "keywords": ["ai", "llm", "machine learning", "ml", "deep learning", "genai", "langchain", "langgraph", "rag", "artificial intelligence", "nlp", "data science"],
        "core_skills": [
            "Python", "NumPy", "pandas", "scikit-learn", "FastAPI", "Embeddings",
            "Vector Search", "RAG", "LangGraph", "Prompt Evaluation", "PyTorch", "MLOps"
        ],
        "levels": [
            {"level_number": 1, "name": "LEVEL 1 — PYTHON & DATA FOUNDATIONS", "theme": "Python Pipelines & Structured Data", "description": "Master clean Python data workflows, vector math, and structured schema validation."},
            {"level_number": 2, "name": "LEVEL 2 — CLASSICAL ML & EMBEDDINGS", "theme": "Predictive Models & Semantic Search", "description": "Train, evaluate, and serve real scikit-learn models and vector similarity engines."},
            {"level_number": 3, "name": "LEVEL 3 — RAG & LLM SERVICES", "theme": "Retrieval-Augmented Generation & APIs", "description": "Build document ingestion pipelines, semantic retrieval, and typed FastAPI AI services."},
            {"level_number": 4, "name": "LEVEL 4 — AGENTIC WORKFLOWS", "theme": "Stateful LangGraph Agents & Tool Use", "description": "Orchestrate multi-step reasoning graphs with tool calling, memory, and automated evals."},
            {"level_number": 5, "name": "LEVEL 5 — PRODUCTION AI SYSTEMS", "theme": "Guardrails, Evaluation & Scalable Serving", "description": "Ship monitored, latency-optimized, cost-controlled AI applications with evaluation harnesses."},
        ],
        "projects": [
            {
                "level_number": 1,
                "title": "Automated Dataset Explorer & Cleaning CLI",
                "slug": "automated-dataset-explorer-cli",
                "description": "Build a Python CLI tool that profiles CSV/JSON datasets, detects missing values and outliers, and outputs clean schema reports.",
                "overview": "Write a modular Python data inspection toolkit using pandas, NumPy, and Pydantic that turns messy raw files into clean, validated ML-ready datasets.",
                "why_build_this": "Garbage data breaks every AI model. Mastering data profiling and validation gives you an immediate advantage in real ML engineering.",
                "difficulty": "beginner",
                "estimated_hours": 10,
                "skills_required": ["Python", "pandas", "Data Cleaning"],
                "technologies": ["Python", "pandas", "NumPy", "Pydantic"],
                "learning_outcomes": ["Profile numeric and categorical distributions programmatically", "Detect missing data, duplicates, and anomalies cleanly", "Validate dataset schemas with Pydantic"],
                "prerequisites": ["Basic Python syntax (loops, lists, dictionaries)"],
                "project_objectives": ["Parse arbitrary CSV/JSON inputs via CLI flags", "Generate summary statistics and anomaly flags", "Export cleaned dataset and Markdown quality report"],
                "expected_final_outcome": "A reusable Python data quality CLI you can run before every modeling project.",
                "depends_on_slugs": [],
            },
            {
                "level_number": 2,
                "title": "Customer Churn Predictor & Explainability API",
                "slug": "customer-churn-predictor-api",
                "description": "Train, cross-validate, and serve a scikit-learn classification pipeline via FastAPI with per-prediction feature explanations.",
                "overview": "Go end-to-end from feature engineering and baseline comparison to serialized scikit-learn pipelines served behind typed FastAPI endpoints.",
                "why_build_this": "Notebooks alone don't ship value—wrapping a properly evaluated model in a clean typed API teaches real ML engineering discipline.",
                "difficulty": "beginner",
                "estimated_hours": 16,
                "skills_required": ["Python", "scikit-learn", "FastAPI", "Model Evaluation"],
                "technologies": ["Python", "scikit-learn", "FastAPI", "Pydantic", "pandas"],
                "learning_outcomes": ["Build leak-free ColumnTransformer + Pipeline workflows", "Evaluate precision/recall/ROC-AUC on imbalanced datasets", "Serve validated predictions over HTTP with FastAPI"],
                "prerequisites": ["Python & pandas basics", "Basic statistics"],
                "project_objectives": ["Compare logistic regression, random forest, and gradient boosting", "Prevent data leakage with proper train/test splits", "Expose /predict and /metrics endpoints with Pydantic validation"],
                "expected_final_outcome": "A tested ML inference microservice with documented evaluation metrics.",
                "depends_on_slugs": ["automated-dataset-explorer-cli"],
            },
            {
                "level_number": 2,
                "title": "Semantic Vector Search Engine",
                "slug": "semantic-vector-search-engine",
                "description": "Build a hybrid keyword + semantic vector search engine over technical documentation with cosine similarity ranking.",
                "overview": "Understand how modern retrieval actually works under the hood by building document chunking, TF-IDF / dense embeddings, cosine similarity search, and relevance scoring.",
                "why_build_this": "RAG quality lives or dies on retrieval. Implementing vector search from first principles makes every AI system you build dramatically better.",
                "difficulty": "intermediate",
                "estimated_hours": 18,
                "skills_required": ["Python", "Embeddings", "Vector Search", "Linear Algebra"],
                "technologies": ["Python", "NumPy", "scikit-learn", "FastAPI"],
                "learning_outcomes": ["Chunk documents with overlap while preserving metadata", "Compute vector similarity and reciprocal rank fusion", "Measure retrieval quality with Recall@K and MRR"],
                "prerequisites": ["Python functions & NumPy arrays", "FastAPI fundamentals"],
                "project_objectives": ["Ingest Markdown/text docs into searchable chunks", "Combine lexical and vector similarity scoring", "Benchmark top-k retrieval accuracy against test queries"],
                "expected_final_outcome": "A fast semantic search API with measurable retrieval benchmarks.",
                "depends_on_slugs": ["customer-churn-predictor-api"],
            },
            {
                "level_number": 3,
                "title": "Document RAG Knowledge Assistant",
                "slug": "document-rag-knowledge-assistant",
                "description": "Build a Retrieval-Augmented Generation Q&A app with grounded inline citations, streaming responses, and hallucination checks.",
                "overview": "Combine your vector search index with structured LLM prompting so users upload docs and receive strictly cited answers backed by retrieved passages.",
                "why_build_this": "RAG is the backbone of enterprise AI apps; building citations and refusal handling teaches you how to make LLMs trustworthy.",
                "difficulty": "intermediate",
                "estimated_hours": 24,
                "skills_required": ["RAG", "LangChain", "Vector Search", "FastAPI", "React"],
                "technologies": ["Python", "FastAPI", "LangChain", "Vector DB", "React"],
                "learning_outcomes": ["Design grounded prompts with strict source citations", "Stream token responses over Server-Sent Events", "Detect unanswerable questions instead of hallucinating"],
                "prerequisites": ["Semantic search fundamentals", "REST APIs"],
                "project_objectives": ["Ingest PDF/Markdown docs with source metadata", "Retrieve top passages and generate cited answers", "Add a clean web chat interface displaying source snippets"],
                "expected_final_outcome": "A working grounded RAG assistant that cites exact source passages for every answer.",
                "depends_on_slugs": ["semantic-vector-search-engine"],
            },
            {
                "level_number": 4,
                "title": "Stateful Multi-Agent Workflow with LangGraph",
                "slug": "stateful-multi-agent-langgraph",
                "description": "Engineer a multi-step LangGraph agent (Planner -> Researcher -> Critic -> Synthesizer) with structured Pydantic handoffs.",
                "overview": "Move beyond single prompt calls by building a typed LangGraph state machine with conditional routing, tool execution, retry loops, and structured intermediate outputs.",
                "why_build_this": "Complex tasks require decomposed reasoning, deterministic routing, and schema validation—exactly what LangGraph excels at.",
                "difficulty": "advanced",
                "estimated_hours": 28,
                "skills_required": ["LangGraph", "Structured Outputs", "Tool Calling", "State Machines"],
                "technologies": ["Python", "LangGraph", "LangChain", "Pydantic", "FastAPI"],
                "learning_outcomes": ["Model typed workflow state and conditional edges in LangGraph", "Implement bounded self-critique/revision loops", "Log every node transition for transparent debugging"],
                "prerequisites": ["RAG & LLM API familiarity", "Pydantic validation"],
                "project_objectives": ["Build a 4-node graph with strict Pydantic state schemas", "Implement conditional branching when quality checks fail", "Expose execution traces to the frontend UI"],
                "expected_final_outcome": "A reliable multi-agent workflow engine with inspectable reasoning traces.",
                "depends_on_slugs": ["document-rag-knowledge-assistant"],
            },
            {
                "level_number": 5,
                "title": "Production AI Evaluation & Guardrails Platform",
                "slug": "production-ai-evaluation-platform",
                "description": "Build an automated LLM evaluation harness, prompt regression tester, latency/cost tracker, and safety guardrail middleware.",
                "overview": "Build the production engineering layer around AI apps: golden test suites, automated rubric scoring, prompt versioning, injection filters, and real-time cost/latency dashboards.",
                "why_build_this": "Shipping AI to real users requires systematic testing and observability—this separates demo builders from senior AI engineers.",
                "difficulty": "expert",
                "estimated_hours": 36,
                "skills_required": ["LLM Evaluation", "Observability", "Guardrails", "Full Stack"],
                "technologies": ["Python", "FastAPI", "LangGraph", "React", "MongoDB", "Docker"],
                "learning_outcomes": ["Build repeatable golden-dataset regression tests for AI pipelines", "Implement input/output schema and prompt-injection guardrails", "Track token usage, p95 latency, and quality pass rates across prompt versions"],
                "prerequisites": ["Multi-agent workflows and RAG experience"],
                "project_objectives": ["Run automated eval batches comparing two prompt/model variants", "Enforce latency budgets and fallback providers cleanly", "Visualize score regressions and cost breakdowns in a web UI"],
                "expected_final_outcome": "A production AI engineering platform proving senior-level AI system reliability.",
                "depends_on_slugs": ["stateful-multi-agent-langgraph"],
            },
        ],
    },
    "backend": {
        "domain_name": "Backend Engineering & Distributed Systems",
        "keywords": ["backend", "api", "microservices", "distributed", "server", "node", "express", "fastapi", "go", "golang", "database", "sql", "postgresql"],
        "core_skills": [
            "HTTP & REST", "Databases (SQL/NoSQL)", "Authentication", "Caching (Redis)",
            "Message Queues", "Testing", "Docker", "Observability", "System Design"
        ],
        "levels": [
            {"level_number": 1, "name": "LEVEL 1 — SERVER FUNDAMENTALS", "theme": "CLI Tools & Clean HTTP APIs", "description": "Master request lifecycles, schema validation, and structured backend code organization."},
            {"level_number": 2, "name": "LEVEL 2 — DATA & SECURITY", "theme": "Databases, Transactions & Auth", "description": "Model relational & document data cleanly and build hardened authentication services."},
            {"level_number": 3, "name": "LEVEL 3 — ASYNC & CACHING", "theme": "Background Workers & Redis", "description": "Decouple slow workloads with queues and accelerate hot reads with caching."},
            {"level_number": 4, "name": "LEVEL 4 — DISTRIBUTED PATTERNS", "theme": "Gateways, Rate Limiting & Events", "description": "Protect services under load and coordinate multi-service event workflows."},
            {"level_number": 5, "name": "LEVEL 5 — PRODUCTION SCALE", "theme": "Observability, Containers & Resilience", "description": "Engineer fault-tolerant, monitored, horizontally scalable backend systems."},
        ],
        "projects": [
            {
                "level_number": 1,
                "title": "Structured REST API with Validation & Pagination",
                "slug": "structured-rest-api-service",
                "description": "Design a clean RESTful task & project API with strict schema validation, filtering, cursor pagination, and OpenAPI docs.",
                "overview": "Build a clean layered backend service separating routes, controllers, services, and persistence with full automated integration tests.",
                "why_build_this": "Clean API ergonomics and layering make every future service faster to build and far easier to maintain.",
                "difficulty": "beginner",
                "estimated_hours": 14,
                "skills_required": ["HTTP", "REST", "Validation", "Database CRUD"],
                "technologies": ["Node.js", "Express.js", "PostgreSQL", "Zod"],
                "learning_outcomes": ["Structure routes, services, and data access layers cleanly", "Implement pagination, filtering, and consistent error contracts", "Write automated HTTP integration tests"],
                "prerequisites": ["Basic JavaScript or Python programming"],
                "project_objectives": ["Expose versioned /api/v1 endpoints with schema validation", "Support filtering, sorting, and pagination", "Document every endpoint with OpenAPI / Swagger"],
                "expected_final_outcome": "A clean, tested, documented REST API service.",
                "depends_on_slugs": [],
            },
            {
                "level_number": 2,
                "title": "Hardened Auth & RBAC Identity Service",
                "slug": "hardened-auth-rbac-service",
                "description": "Build a standalone identity provider supporting bcrypt hashing, JWT access/refresh rotation, API keys, and audit logs.",
                "overview": "Implement secure authentication and role-based permissions with token revocation, rate limiting, and full security tests.",
                "why_build_this": "Mastering auth, sessions, and security headers protects every backend system you will ever ship.",
                "difficulty": "intermediate",
                "estimated_hours": 20,
                "skills_required": ["Security", "JWT", "Database Design", "Middleware"],
                "technologies": ["Node.js", "Express.js", "PostgreSQL", "JWT", "bcryptjs"],
                "learning_outcomes": ["Implement secure refresh token rotation and revocation", "Design normalized RBAC roles and permission checks", "Log security-sensitive audit events reliably"],
                "prerequisites": ["REST API fundamentals and SQL/NoSQL CRUD"],
                "project_objectives": ["Implement registration, login, refresh rotation, and logout", "Add granular RBAC middleware and rate limiting", "Write security test cases covering expired/tampered tokens"],
                "expected_final_outcome": "A production-grade authentication and permissions microservice.",
                "depends_on_slugs": ["structured-rest-api-service"],
            },
            {
                "level_number": 3,
                "title": "Async Job Queue & Webhook Delivery Worker",
                "slug": "async-job-queue-webhook-worker",
                "description": "Build a reliable background job processor with exponential backoff retries, dead-letter queues, and idempotent webhook signing.",
                "overview": "Decouple long-running tasks from HTTP requests using Redis-backed queues, worker processes, HMAC webhook signatures, and retry scheduling.",
                "why_build_this": "Real backends never block HTTP requests for slow external calls—learning queues and idempotency is essential for senior backend work.",
                "difficulty": "intermediate",
                "estimated_hours": 24,
                "skills_required": ["Redis", "Queues", "Idempotency", "Concurrency"],
                "technologies": ["Node.js", "Redis", "PostgreSQL", "Docker"],
                "learning_outcomes": ["Design idempotent job handlers safe against duplicate delivery", "Implement exponential backoff and dead-letter queues", "Verify webhook authenticity using HMAC-SHA256 signatures"],
                "prerequisites": ["REST APIs and database transactions"],
                "project_objectives": ["Enqueue jobs via API and process them in isolated workers", "Retry failed deliveries with backoff and expose job status", "Inspect and replay dead-letter jobs cleanly"],
                "expected_final_outcome": "A resilient asynchronous worker system handling flaky downstream APIs gracefully.",
                "depends_on_slugs": ["hardened-auth-rbac-service"],
            },
            {
                "level_number": 4,
                "title": "Distributed Rate-Limited API Gateway",
                "slug": "distributed-rate-limited-api-gateway",
                "description": "Engineer a reverse-proxy API gateway with sliding-window Redis rate limiting, circuit breakers, response caching, and request tracing.",
                "overview": "Build the traffic control layer that sits in front of microservices: routing, per-tenant token-bucket limits, cache invalidation, and correlation IDs.",
                "why_build_this": "Understanding gateways, backpressure, and circuit breakers prepares you for high-traffic distributed architecture.",
                "difficulty": "advanced",
                "estimated_hours": 28,
                "skills_required": ["Caching", "Rate Limiting", "System Design", "Networking"],
                "technologies": ["Node.js", "Redis", "Nginx", "Docker"],
                "learning_outcomes": ["Implement atomic Redis sliding-window rate limiters", "Build circuit breakers to isolate failing upstream services", "Propagate correlation IDs and measure p95/p99 latencies"],
                "prerequisites": ["Async backend services and Redis experience"],
                "project_objectives": ["Proxy traffic to multiple backend services dynamically", "Enforce tiered per-key rate limits returning standard Retry-After headers", "Load-test throughput and verify graceful degradation"],
                "expected_final_outcome": "A benchmarked API gateway handling simulated traffic spikes and upstream failures.",
                "depends_on_slugs": ["async-job-queue-webhook-worker"],
            },
            {
                "level_number": 5,
                "title": "Multi-Tenant Event-Driven Analytics Backend",
                "slug": "multi-tenant-event-analytics-backend",
                "description": "Architect a high-throughput event ingestion and aggregation service with batch writes, rollup caches, observability, and Docker Compose.",
                "overview": "Design a backend capable of ingesting thousands of telemetry events per minute, aggregating real-time rollups, isolating tenants, and exposing health/metrics endpoints.",
                "why_build_this": "Combines ingestion buffering, schema partitioning, caching, and operational observability into a real distributed systems capstone.",
                "difficulty": "expert",
                "estimated_hours": 38,
                "skills_required": ["Distributed Systems", "Performance Tuning", "Docker", "Observability"],
                "technologies": ["Node.js", "PostgreSQL", "Redis", "Docker", "GitHub Actions"],
                "learning_outcomes": ["Batch high-frequency writes to avoid database contention", "Design pre-aggregated rollup queries for sub-50ms dashboards", "Instrument structured logs, metrics, and zero-downtime health probes"],
                "prerequisites": ["Queues, caching, and gateway architecture"],
                "project_objectives": ["Build buffered event ingestion API with schema validation", "Compute hourly/daily tenant metrics via background aggregators", "Benchmark with load tests and deploy via Docker Compose"],
                "expected_final_outcome": "A production-grade analytics backend demonstrating senior distributed systems craftsmanship.",
                "depends_on_slugs": ["distributed-rate-limited-api-gateway"],
            },
        ],
    },
    "devops": {
        "domain_name": "DevOps & Cloud Infrastructure",
        "keywords": ["devops", "cloud", "docker", "kubernetes", "k8s", "terraform", "aws", "ci/cd", "cicd", "sre", "linux", "infrastructure"],
        "core_skills": [
            "Linux & Shell", "Git", "Docker", "CI/CD (GitHub Actions)",
            "Networking & Nginx", "Terraform (IaC)", "Kubernetes", "Monitoring & Observability"
        ],
        "levels": [
            {"level_number": 1, "name": "LEVEL 1 — LINUX & AUTOMATION", "theme": "Shell Scripting & System Fundamentals", "description": "Automate repetitive operational tasks and inspect processes, ports, and logs confidently."},
            {"level_number": 2, "name": "LEVEL 2 — CONTAINERIZATION", "theme": "Docker & Multi-Service Stacks", "description": "Package multi-tier apps cleanly with hardened Dockerfiles and Compose networks."},
            {"level_number": 3, "name": "LEVEL 3 — CI/CD AUTOMATION", "theme": "Automated Testing & Release Pipelines", "description": "Build zero-touch test, security scan, and deployment workflows."},
            {"level_number": 4, "name": "LEVEL 4 — INFRASTRUCTURE AS CODE", "theme": "Reproducible Cloud Provisioning", "description": "Define networks, compute, and secrets declaratively with Terraform."},
            {"level_number": 5, "name": "LEVEL 5 — KUBERNETES & SRE", "theme": "Orchestration, Scaling & Observability", "description": "Run self-healing, auto-scaled workloads with full metrics, logs, and alerts."},
        ],
        "projects": [
            {
                "level_number": 1,
                "title": "Server Health & Log Diagnostics CLI Toolkit",
                "slug": "server-health-log-diagnostics-cli",
                "description": "Write a POSIX/Bash + Python operational toolkit that monitors disk, CPU, ports, and parses Nginx/app logs for error spikes.",
                "overview": "Build a clean, flag-driven CLI utility that turns raw Linux system metrics and log streams into actionable alerts.",
                "why_build_this": "Every DevOps/SRE career rests on deep fluency with Linux processes, networking, exit codes, and log inspection.",
                "difficulty": "beginner",
                "estimated_hours": 10,
                "skills_required": ["Linux", "Bash", "Networking", "Git"],
                "technologies": ["Bash", "Linux", "Python", "Git"],
                "learning_outcomes": ["Write safe Bash scripts with set -euo pipefail", "Inspect open ports, memory, and systemd/process trees", "Parse structured logs and exit with meaningful status codes"],
                "prerequisites": ["Basic terminal navigation"],
                "project_objectives": ["Report CPU, RAM, disk, and HTTP health checks cleanly", "Detect 5xx error spikes in log files", "Package with automated test fixtures"],
                "expected_final_outcome": "A practical ops diagnostics CLI toolkit ready for any Linux host.",
                "depends_on_slugs": [],
            },
            {
                "level_number": 2,
                "title": "Containerized Multi-Tier Web Stack",
                "slug": "containerized-multi-tier-stack",
                "description": "Containerize a Frontend + API + Database + Nginx Reverse Proxy stack using multi-stage builds, non-root users, and Docker Compose.",
                "overview": "Transform a multi-service application into an isolated, reproducible Docker Compose architecture with healthchecks and named volumes.",
                "why_build_this": "Writing lean, secure multi-stage Dockerfiles eliminates 'works on my machine' problems permanently.",
                "difficulty": "beginner",
                "estimated_hours": 16,
                "skills_required": ["Docker", "Docker Compose", "Nginx", "Networking"],
                "technologies": ["Docker", "Docker Compose", "Nginx", "Linux"],
                "learning_outcomes": ["Reduce image size using multi-stage Docker builds", "Configure internal container networks and persistent volumes", "Route traffic cleanly through an Nginx reverse proxy"],
                "prerequisites": ["Linux CLI fundamentals", "Basic understanding of web services"],
                "project_objectives": ["Write non-root multi-stage Dockerfiles for frontend & API", "Wire healthchecks and startup ordering in docker-compose.yml", "Configure Nginx TLS/reverse-proxy routing"],
                "expected_final_outcome": "A 1-command production-like containerized stack with clean image sizes and healthchecks.",
                "depends_on_slugs": ["server-health-log-diagnostics-cli"],
            },
            {
                "level_number": 3,
                "title": "End-to-End CI/CD Release Pipeline",
                "slug": "end-to-end-cicd-pipeline",
                "description": "Build a GitHub Actions pipeline automating linting, unit/integration tests, container vulnerability scanning, and tagged registry releases.",
                "overview": "Automate every gate from Pull Request to production artifact with matrix builds, dependency caching, and rollback-safe deployment scripts.",
                "why_build_this": "Reliable automated pipelines let teams ship confidently dozens of times a day without manual mistakes.",
                "difficulty": "intermediate",
                "estimated_hours": 18,
                "skills_required": ["GitHub Actions", "Docker", "Automated Testing", "Security Scanning"],
                "technologies": ["GitHub Actions", "Docker", "YAML", "Git"],
                "learning_outcomes": ["Design fast cached CI workflows with parallel jobs", "Integrate secret scanning and container image vulnerability checks", "Automate semantic version tagging and safe deployments"],
                "prerequisites": ["Git branching and Docker fundamentals"],
                "project_objectives": ["Gate PRs with lint, test, and build checks", "Publish versioned Docker images on release tags", "Document and verify a clean rollback procedure"],
                "expected_final_outcome": "A reusable CI/CD blueprint enforcing quality and security automatically.",
                "depends_on_slugs": ["containerized-multi-tier-stack"],
            },
            {
                "level_number": 4,
                "title": "Modular Terraform Cloud Infrastructure",
                "slug": "modular-terraform-cloud-infra",
                "description": "Provision a complete VPC, subnets, security groups, managed database, and container runtime declaratively using reusable Terraform modules.",
                "overview": "Encode staging and production environments cleanly with Terraform modules, remote state locking, and drift detection.",
                "why_build_this": "ClickOps doesn't scale or survive disasters; Infrastructure as Code makes environments auditable and reproducible.",
                "difficulty": "advanced",
                "estimated_hours": 26,
                "skills_required": ["Terraform", "Cloud Networking", "Security Groups", "State Management"],
                "technologies": ["Terraform", "AWS / LocalStack", "GitHub Actions"],
                "learning_outcomes": ["Structure reusable Terraform modules across dev/staging/prod", "Design least-privilege IAM policies and private subnets", "Run automated terraform plan reviews in Pull Requests"],
                "prerequisites": ["CI/CD pipelines and networking basics"],
                "project_objectives": ["Create VPC, compute, and storage modules with strict variable validation", "Configure remote state backend and locking", "Validate plans locally via LocalStack or cloud sandbox"],
                "expected_final_outcome": "A clean multi-environment IaC repository ready for real cloud workloads.",
                "depends_on_slugs": ["end-to-end-cicd-pipeline"],
            },
            {
                "level_number": 5,
                "title": "Kubernetes Auto-Scaling & Observability Platform",
                "slug": "kubernetes-autoscaling-observability",
                "description": "Deploy a multi-service application to Kubernetes with Ingress, Horizontal Pod Autoscaling, rolling zero-downtime updates, and Prometheus/Grafana alerts.",
                "overview": "Run a resilient cluster workload (local Kind/Minikube or cloud) complete with liveness/readiness probes, HPA load testing, and golden-signal dashboards.",
                "why_build_this": "Synthesizes container orchestration, traffic management, and SRE observability into an end-to-end production platform.",
                "difficulty": "expert",
                "estimated_hours": 34,
                "skills_required": ["Kubernetes", "Observability", "Autoscaling", "SRE"],
                "technologies": ["Kubernetes", "Docker", "Nginx Ingress", "Prometheus", "Grafana"],
                "learning_outcomes": ["Author production Deployment, Service, ConfigMap, and HPA manifests", "Verify zero-downtime rolling updates under synthetic traffic", "Build latency, traffic, error, and saturation dashboards with alerts"],
                "prerequisites": ["Docker, CI/CD, and cloud networking"],
                "project_objectives": ["Deploy multi-tier app with readiness probes and resource limits", "Trigger HPA scaling cleanly under load test", "Configure golden-signal dashboards and actionable alert rules"],
                "expected_final_outcome": "A battle-tested Kubernetes + observability blueprint demonstrating senior DevOps/SRE mastery.",
                "depends_on_slugs": ["modular-terraform-cloud-infra"],
            },
        ],
    },
    "frontend": {
        "domain_name": "Modern Frontend Engineering",
        "keywords": ["frontend", "front-end", "react", "ui", "ux", "css", "tailwind", "javascript", "typescript", "nextjs"],
        "core_skills": [
            "HTML5", "CSS3", "Responsive Design", "JavaScript ES6+", "TypeScript",
            "React", "State Management", "Accessibility", "Testing", "Web Performance"
        ],
        "levels": [
            {"level_number": 1, "name": "LEVEL 1 — CORE WEB CRAFT", "theme": "Semantic Markup, CSS & Vanilla JS", "description": "Build accessible, responsive interfaces with rock-solid browser fundamentals."},
            {"level_number": 2, "name": "LEVEL 2 — REACT & APIs", "theme": "Component Systems & Async UX", "description": "Master React hooks, routing, and resilient asynchronous UI states."},
            {"level_number": 3, "name": "LEVEL 3 — TYPESCRIPT & STATE", "theme": "Type-Safe Architecture & Complex State", "description": "Manage complex client workflows cleanly with TypeScript and reducers."},
            {"level_number": 4, "name": "LEVEL 4 — DESIGN SYSTEMS", "theme": "Reusable Primitives & Accessibility", "description": "Engineer keyboard-accessible component libraries and theme tokens."},
            {"level_number": 5, "name": "LEVEL 5 — PRODUCTION FRONTEND", "theme": "Performance, Testing & Real-Time UI", "description": "Deliver ultra-smooth, tested, offline-capable web applications."},
        ],
        "projects": [
            {
                "level_number": 1,
                "title": "Responsive Portfolio & Theme Showcase",
                "slug": "responsive-portfolio-theme-showcase",
                "description": "Build an accessible, animation-polished portfolio with fluid CSS Grid layouts and persisted light/dark themes.",
                "overview": "Craft a crisp personal site showcasing modern layout primitives, keyboard navigation, and zero-dependency CSS design tokens.",
                "why_build_this": "Great frontend engineers own CSS layout and accessibility deeply instead of fighting styles blindly.",
                "difficulty": "beginner",
                "estimated_hours": 10,
                "skills_required": ["HTML5", "CSS3", "JavaScript"],
                "technologies": ["HTML5", "CSS3", "JavaScript", "Git"],
                "learning_outcomes": ["Master CSS Grid, Flexbox, and custom properties", "Implement WCAG-compliant contrast and focus rings", "Persist theme selection cleanly"],
                "prerequisites": ["Basic HTML/CSS curiosity"],
                "project_objectives": ["Build mobile-first responsive sections", "Add dark/light theme switcher", "Achieve 95+ Lighthouse Accessibility"],
                "expected_final_outcome": "A fast, accessible static showcase live on the web.",
                "depends_on_slugs": [],
            },
            {
                "level_number": 2,
                "title": "Live Weather & Air Quality Dashboard",
                "slug": "live-weather-air-quality-dashboard",
                "description": "Build a React + Tailwind dashboard consuming live weather and geocoding APIs with skeleton loaders and charts.",
                "overview": "Fetch and render real-time environmental telemetry with debounced city autocomplete, abortable requests, and interactive forecast graphs.",
                "why_build_this": "Teaches debouncing, race-condition prevention (AbortController), and crisp loading/error UX.",
                "difficulty": "beginner",
                "estimated_hours": 14,
                "skills_required": ["React", "Tailwind CSS", "Async Fetch"],
                "technologies": ["React", "Vite", "Tailwind CSS", "Recharts"],
                "learning_outcomes": ["Prevent stale async responses with AbortController", "Design skeleton loading and retryable error states", "Compose clean custom React hooks"],
                "prerequisites": ["HTML/CSS/JS fundamentals"],
                "project_objectives": ["Add debounced city search and saved locations", "Visualize hourly temperature and precipitation trends", "Toggle metric/imperial units cleanly"],
                "expected_final_outcome": "A responsive, rock-solid React API dashboard.",
                "depends_on_slugs": ["responsive-portfolio-theme-showcase"],
            },
            {
                "level_number": 3,
                "title": "TypeScript Personal Finance & Budget Studio",
                "slug": "typescript-finance-budget-studio",
                "description": "Build a strongly typed React + TypeScript expense studio with multi-filter queries, charts, recurring rules, and undo/redo.",
                "overview": "Combine TypeScript discriminated unions with useReducer state architecture to build a fast, bug-resistant financial workspace.",
                "why_build_this": "TypeScript shines when domain state gets complex—building undo/redo and strict reducers cements professional frontend habits.",
                "difficulty": "intermediate",
                "estimated_hours": 20,
                "skills_required": ["TypeScript", "React", "State Architecture"],
                "technologies": ["React", "TypeScript", "Tailwind CSS", "Recharts"],
                "learning_outcomes": ["Model actions and state safely with discriminated unions", "Implement undo/redo history stacks cleanly", "Validate numeric inputs and currency formatting accurately"],
                "prerequisites": ["React hooks and JavaScript ES6+"],
                "project_objectives": ["Support full transaction CRUD with undo/redo", "Visualize category budgets and monthly cashflow", "Export/import JSON and CSV cleanly"],
                "expected_final_outcome": "A strictly typed, zero-warning TypeScript React application.",
                "depends_on_slugs": ["live-weather-air-quality-dashboard"],
            },
            {
                "level_number": 4,
                "title": "Accessible UI Component Library & Docs Site",
                "slug": "accessible-ui-component-library",
                "description": "Engineer a reusable React + TypeScript design system (Modal, Combobox, Tabs, Toast, DataTable) with full WAI-ARIA keyboard support.",
                "overview": "Build the foundational UI primitives senior frontend engineers create for teams, complete with focus trapping, portals, and interactive documentation.",
                "why_build_this": "Building accessible primitives from scratch teaches browser focus management, ARIA roles, and clean API ergonomics.",
                "difficulty": "advanced",
                "estimated_hours": 28,
                "skills_required": ["Accessibility", "Design Systems", "TypeScript", "React"],
                "technologies": ["React", "TypeScript", "Tailwind CSS", "Playwright"],
                "learning_outcomes": ["Implement keyboard arrow navigation and modal focus traps", "Design composable polymorphic component APIs", "Verify keyboard and screen-reader behavior via automated tests"],
                "prerequisites": ["React & TypeScript fluency"],
                "project_objectives": ["Build 8 accessible primitives with dark/light tokens", "Write an interactive playground documenting props and states", "Add automated keyboard accessibility tests"],
                "expected_final_outcome": "A publish-ready accessible UI component library.",
                "depends_on_slugs": ["typescript-finance-budget-studio"],
            },
            {
                "level_number": 5,
                "title": "High-Performance Collaborative Kanban Workspace",
                "slug": "high-performance-kanban-workspace",
                "description": "Build a Linear/Trello-inspired workspace with drag-and-drop, keyboard command palette (Cmd+K), virtualized lists, and optimistic offline sync.",
                "overview": "Push frontend craftsmanship to production standards with smooth animations, command-palette navigation, memoized rendering, and Playwright E2E coverage.",
                "why_build_this": "Interactive productivity tools test every frontend discipline simultaneously: UX feel, rendering performance, keyboard mastery, and state resilience.",
                "difficulty": "expert",
                "estimated_hours": 36,
                "skills_required": ["Performance Profiling", "Complex Interactions", "E2E Testing"],
                "technologies": ["React", "TypeScript", "Framer Motion", "Tailwind CSS", "Playwright"],
                "learning_outcomes": ["Profile and eliminate wasted React re-renders with DevTools", "Build keyboard-first Cmd+K search and drag-and-drop workflows", "Ship comprehensive Playwright end-to-end test suites"],
                "prerequisites": ["Component architecture, TypeScript, and accessibility"],
                "project_objectives": ["Implement drag-and-drop columns and cards with keyboard fallback", "Add Cmd+K command palette and instant filtering", "Maintain 60fps interaction with 1,000+ cards and full E2E tests"],
                "expected_final_outcome": "A flagship interactive frontend product worthy of top engineering teams.",
                "depends_on_slugs": ["accessible-ui-component-library"],
            },
        ],
    },
    "mobile": {
        "domain_name": "Cross-Platform Mobile App Development",
        "keywords": ["mobile", "react native", "flutter", "ios", "android", "expo", "swift", "kotlin", "app development"],
        "core_skills": [
            "Mobile Layouts", "Navigation Stacks", "State Management", "Local Storage",
            "REST APIs", "Device APIs", "Offline Sync", "App Performance & Release"
        ],
        "levels": [
            {"level_number": 1, "name": "LEVEL 1 — MOBILE FOUNDATIONS", "theme": "Declarative Mobile UI & Navigation", "description": "Master touch-friendly layouts, safe areas, and stack/tab navigation."},
            {"level_number": 2, "name": "LEVEL 2 — OFFLINE & DEVICE DATA", "theme": "Local Persistence & Forms", "description": "Store data reliably on-device and craft fluid mobile forms."},
            {"level_number": 3, "name": "LEVEL 3 — NETWORKED APPS", "theme": "APIs, Caching & Geolocation", "description": "Handle unreliable mobile networks gracefully with caching and retries."},
            {"level_number": 4, "name": "LEVEL 4 — FULL-STACK MOBILE", "theme": "Auth, Media & Push Workflows", "description": "Connect secure accounts, camera/media uploads, and live feeds."},
            {"level_number": 5, "name": "LEVEL 5 — PRODUCTION MOBILE", "theme": "Offline-First Sync & Store Release", "description": "Optimize 60fps gestures, background sync, and store-ready builds."},
        ],
        "projects": [
            {
                "level_number": 1,
                "title": "Daily Habit & Focus Timer App",
                "slug": "daily-habit-focus-timer-app",
                "description": "Build a clean mobile habit tracker with streak calendars, Pomodoro focus timers, and haptic feedback.",
                "overview": "Learn mobile layout ergonomics, safe areas, tab navigation, and local state persistence by shipping a sleek personal utility app.",
                "why_build_this": "A daily utility app forces you to obsess over thumb-zone ergonomics, typography legibility, and smooth mobile state updates.",
                "difficulty": "beginner",
                "estimated_hours": 12,
                "skills_required": ["Mobile UI", "Navigation", "Local Storage"],
                "technologies": ["React Native", "Expo", "TypeScript"],
                "learning_outcomes": ["Design responsive screens respecting iOS/Android safe areas", "Configure bottom tabs and stack navigation cleanly", "Persist daily habit logs locally on device"],
                "prerequisites": ["JavaScript / React basics"],
                "project_objectives": ["Create habit CRUD with daily check-in streaks", "Add background-safe countdown focus timer", "Support light and dark mobile system themes"],
                "expected_final_outcome": "A polished habit app running smoothly on iOS and Android simulators.",
                "depends_on_slugs": [],
            },
            {
                "level_number": 2,
                "title": "Offline-First Pocket Expense Companion",
                "slug": "offline-first-pocket-expense",
                "description": "Create a fast on-device expense tracker using SQLite/AsyncStorage with instant entry, category charts, and receipt photo capture.",
                "overview": "Build a zero-latency mobile finance companion that works completely offline and integrates native camera/gallery pickers.",
                "why_build_this": "Mobile apps must feel instant even on airplanes—local SQLite storage and device permissions are core mobile skills.",
                "difficulty": "intermediate",
                "estimated_hours": 18,
                "skills_required": ["On-Device SQLite", "Camera Permissions", "Charts"],
                "technologies": ["React Native", "Expo", "SQLite", "TypeScript"],
                "learning_outcomes": ["Store relational data locally with mobile SQLite", "Request camera/media permissions respectfully with fallbacks", "Optimize scrolling lists using FlatList virtualization"],
                "prerequisites": ["Mobile navigation and state basics"],
                "project_objectives": ["Log expenses in under 3 taps with optional receipt photos", "Display monthly spending charts and category budgets", "Export summaries cleanly via native share sheet"],
                "expected_final_outcome": "A fast, reliable offline-first mobile utility app.",
                "depends_on_slugs": ["daily-habit-focus-timer-app"],
            },
            {
                "level_number": 3,
                "title": "Location-Aware Weather & Trail Companion",
                "slug": "location-aware-weather-companion",
                "description": "Build a geolocation-powered mobile app fetching live weather/trail feeds with pull-to-refresh, caching, and offline banners.",
                "overview": "Integrate GPS permissions, resilient API caching, and graceful degraded offline modes.",
                "why_build_this": "Mobile networks drop constantly; handling stale-while-revalidate caching and GPS state cleanly defines professional mobile engineering.",
                "difficulty": "intermediate",
                "estimated_hours": 20,
                "skills_required": ["Geolocation", "API Caching", "Offline UX"],
                "technologies": ["React Native", "Expo", "TypeScript", "REST APIs"],
                "learning_outcomes": ["Integrate device GPS with fallback manual city search", "Cache API responses and display clear offline banners", "Implement pull-to-refresh and skeleton loading states"],
                "prerequisites": ["Async networking and local storage"],
                "project_objectives": ["Fetch live local conditions automatically on open", "Support saved favorite places with cached forecasts", "Handle airplane mode cleanly without crashes"],
                "expected_final_outcome": "A resilient location-aware mobile app.",
                "depends_on_slugs": ["offline-first-pocket-expense"],
            },
            {
                "level_number": 4,
                "title": "Authenticated Social Fitness Feed",
                "slug": "authenticated-social-fitness-feed",
                "description": "Build a full-stack mobile fitness community with secure token storage, paginated workout feeds, likes, and media uploads.",
                "overview": "Pair a mobile client with a REST API using encrypted SecureStore tokens, infinite scroll feeds, and optimistic like interactions.",
                "why_build_this": "Connects mobile UI craft with real backend auth, pagination, and secure credential storage.",
                "difficulty": "advanced",
                "estimated_hours": 28,
                "skills_required": ["Secure Storage", "Infinite Scroll", "Full Stack Mobile"],
                "technologies": ["React Native", "Expo", "Node.js", "MongoDB", "JWT"],
                "learning_outcomes": ["Store auth tokens in hardware-backed SecureStore/Keychain", "Implement cursor-paginated infinite lists with optimistic UI", "Upload compressed user media reliably"],
                "prerequisites": ["REST APIs and mobile list virtualization"],
                "project_objectives": ["Implement login/signup with persistent secure sessions", "Build workout post creation and paginated community feed", "Add optimistic likes and comments with rollback on error"],
                "expected_final_outcome": "A responsive social mobile app connected to a live backend.",
                "depends_on_slugs": ["location-aware-weather-companion"],
            },
            {
                "level_number": 5,
                "title": "Offline-Sync Collaborative Notes App",
                "slug": "offline-sync-collaborative-notes",
                "description": "Engineer a flagship mobile workspace with local-first editing, conflict-aware background sync, smooth gesture animations, and store-ready build config.",
                "overview": "Build a production-grade mobile app featuring optimistic local writes, queued sync on reconnect, 60fps gestures, and automated E2E flows.",
                "why_build_this": "Local-first synchronization and smooth native animations represent senior-level mobile engineering.",
                "difficulty": "expert",
                "estimated_hours": 36,
                "skills_required": ["Offline Sync", "Gesture Animations", "Release Engineering"],
                "technologies": ["React Native", "TypeScript", "SQLite", "Node.js", "WebSockets"],
                "learning_outcomes": ["Implement an offline mutation queue with conflict resolution", "Build 60fps gesture interactions on the UI thread", "Prepare reproducible production release builds"],
                "prerequisites": ["Full-stack mobile apps and local persistence"],
                "project_objectives": ["Edit notes seamlessly offline and sync automatically on reconnect", "Add smooth swipe gestures and search indexing", "Verify release build configuration and crash reporting"],
                "expected_final_outcome": "A store-ready flagship mobile app showcasing senior architecture.",
                "depends_on_slugs": ["authenticated-social-fitness-feed"],
            },
        ],
    },
}


def detect_domain(learning_goal: str) -> Tuple[str, dict]:
    """Match a user's goal to a rich domain blueprint, or dynamically synthesize one."""
    goal_lower = learning_goal.lower()

    # Priority matching
    best_key = None
    best_hits = 0
    for key, spec in DOMAIN_CATALOG.items():
        hits = sum(1 for kw in spec["keywords"] if kw in goal_lower)
        if hits > best_hits:
            best_hits = hits
            best_key = key

    if best_key and best_hits > 0:
        return best_key, DOMAIN_CATALOG[best_key]

    # Dynamic synthesizer for ANY custom learning goal (e.g., Rust, Cybersecurity, Game Dev, Blockchain, Go)
    return "custom", synthesize_custom_domain(learning_goal)


def synthesize_custom_domain(learning_goal: str) -> dict:
    """Dynamically construct a coherent 5-level hands-on project curriculum for any technical goal."""
    clean_goal = learning_goal.strip()
    slug_base = slugify(clean_goal)[:28]

    # Infer likely primary tools from goal keywords
    g = clean_goal.lower()
    if "rust" in g:
        techs = ["Rust", "Cargo", "Tokio", "Serde", "Git"]
        core_skills = ["Ownership & Borrowing", "Error Handling", "Traits & Generics", "Async Rust", "Systems I/O", "Testing & Benchmarking"]
    elif "cyber" in g or "security" in g or "hack" in g or "appsec" in g:
        techs = ["Python", "Linux", "OWASP", "HTTP/TLS", "Docker"]
        core_skills = ["Networking & HTTP", "Threat Modeling", "Auth Security", "Vulnerability Scanning", "Cryptography Basics", "Incident Forensics"]
    elif "go" in g or "golang" in g:
        techs = ["Go", "PostgreSQL", "Docker", "gRPC/HTTP", "Git"]
        core_skills = ["Go Interfaces", "Concurrency & Channels", "HTTP Services", "SQL Persistence", "Testing & Profiling", "Container Deployment"]
    elif "python" in g:
        techs = ["Python", "FastAPI", "pytest", "SQLite/PostgreSQL", "Docker"]
        core_skills = ["Python Data Structures", "OOP & Modules", "Async I/O", "REST APIs", "Testing (pytest)", "Packaging & Deployment"]
    elif "data" in g:
        techs = ["Python", "SQL", "pandas", "NumPy", "FastAPI"]
        core_skills = ["SQL & Modeling", "Data Cleaning", "ETL Pipelines", "Statistical Analysis", "Visualization", "Workflow Orchestration"]
    else:
        techs = [clean_goal, "Git", "Testing", "REST/CLI", "Docker"]
        core_skills = [
            f"{clean_goal} Fundamentals",
            "Core Architecture & Patterns",
            "Data & State Management",
            "Integration & APIs",
            "Testing & Debugging",
            "Production Deployment",
        ]

    t0, t1, t2 = techs[0], techs[1], techs[2]
    levels = [
        {"level_number": 1, "name": "LEVEL 1 — FOUNDATIONS", "theme": f"Core {clean_goal} Primitives", "description": f"Build muscle memory with {clean_goal} syntax, tooling, and core mental models through focused starter builds."},
        {"level_number": 2, "name": "LEVEL 2 — PRACTICAL APPLICATIONS", "theme": "Real Data & Modular Design", "description": f"Combine core concepts into interactive, data-driven {clean_goal} tools."},
        {"level_number": 3, "name": "LEVEL 3 — SYSTEMS & INTEGRATION", "theme": "Persistence, APIs & Reliability", "description": f"Connect your {clean_goal} codebase with databases, network boundaries, and error recovery."},
        {"level_number": 4, "name": "LEVEL 4 — APPLIED ARCHITECTURE", "theme": "Multi-Module Production Workflows", "description": f"Design extensible, well-tested {clean_goal} applications solving realistic problems."},
        {"level_number": 5, "name": "LEVEL 5 — ADVANCED CAPSTONE", "theme": "Scalable End-to-End Engineering", "description": f"Ship a flagship, performance-tuned, deployed {clean_goal} system."},
    ]

    p1_slug = f"{slug_base}-starter-cli-toolkit"
    p2_slug = f"{slug_base}-interactive-analyzer"
    p3_slug = f"{slug_base}-persistent-service"
    p4_slug = f"{slug_base}-modular-platform"
    p5_slug = f"{slug_base}-production-capstone"

    projects = [
        {
            "level_number": 1,
            "title": f"{clean_goal} Starter CLI & Core Toolkit",
            "slug": p1_slug,
            "description": f"Build a clean command-line utility demonstrating core {clean_goal} fundamentals, argument parsing, and automated tests.",
            "overview": f"Start practicing {clean_goal} immediately by building a self-contained CLI tool that parses structured inputs, applies core domain logic, and prints clean reports.",
            "why_build_this": f"Starting with a focused CLI removes framework noise so you deeply internalize {clean_goal} fundamentals.",
            "difficulty": "beginner",
            "estimated_hours": 10,
            "skills_required": core_skills[:2],
            "technologies": [t0, t1, "Git"],
            "learning_outcomes": [
                f"Set up a clean reproducible {clean_goal} development environment",
                f"Apply foundational {clean_goal} idioms to real inputs and edge cases",
                "Write your first automated unit tests",
            ],
            "prerequisites": ["Basic programming logic and terminal familiarity"],
            "project_objectives": [
                "Parse user arguments and validate invalid inputs gracefully",
                f"Implement 3 core {clean_goal} operations in modular files",
                "Include clear README documentation and unit tests",
            ],
            "expected_final_outcome": f"A clean, tested {clean_goal} starter toolkit running reliably from the terminal.",
            "depends_on_slugs": [],
        },
        {
            "level_number": 2,
            "title": f"{clean_goal} Interactive Data & Workflow Engine",
            "slug": p2_slug,
            "description": f"Build a multi-module {clean_goal} application that ingests real datasets, transforms state, and visualizes or exports structured insights.",
            "overview": f"Step up to real-world complexity by structuring state, error handling, and modular pipelines in {clean_goal}.",
            "why_build_this": f"Handling realistic messy inputs forces you to master {clean_goal} data structures and debugging techniques.",
            "difficulty": "beginner",
            "estimated_hours": 16,
            "skills_required": core_skills[1:4],
            "technologies": [t0, t1, t2],
            "learning_outcomes": [
                "Separate pure business logic cleanly from I/O and presentation",
                "Handle malformed data, timeouts, and partial failures cleanly",
                "Benchmark and verify correctness on realistic test datasets",
            ],
            "prerequisites": [f"{clean_goal} starter project and core syntax"],
            "project_objectives": [
                "Ingest and validate external data sources",
                "Implement filtering, aggregation, and export features",
                "Cover edge cases with integration tests",
            ],
            "expected_final_outcome": f"A polished interactive {clean_goal} workflow application.",
            "depends_on_slugs": [p1_slug],
        },
        {
            "level_number": 3,
            "title": f"{clean_goal} Persistent API & Storage Service",
            "slug": p3_slug,
            "description": f"Engineer a networked {clean_goal} service backed by persistent storage, strict validation, and clean authentication.",
            "overview": f"Move your {clean_goal} skills into multi-user networked software with durable persistence, structured APIs, and security controls.",
            "why_build_this": "Most real engineering systems persist state and talk across networks; this project bridges local scripts to real services.",
            "difficulty": "intermediate",
            "estimated_hours": 22,
            "skills_required": core_skills[2:5],
            "technologies": techs[:4],
            "learning_outcomes": [
                "Design clean persistence models and API contracts",
                "Implement input validation, auth protection, and structured error handling",
                "Test concurrent requests and state consistency",
            ],
            "prerequisites": [f"Modular {clean_goal} programming and HTTP basics"],
            "project_objectives": [
                "Expose documented CRUD & query endpoints",
                "Persist state reliably with schema validation",
                "Add authentication and automated API tests",
            ],
            "expected_final_outcome": f"A secure, persistent {clean_goal} service ready to integrate with client apps.",
            "depends_on_slugs": [p2_slug],
        },
        {
            "level_number": 4,
            "title": f"{clean_goal} Full-Featured Modular Platform",
            "slug": p4_slug,
            "description": f"Architect a real-world {clean_goal} platform combining interactive UI/CLI controls, background processing, and extensible plugins.",
            "overview": f"Design and build a realistic multi-component {clean_goal} product that solves an end-to-end problem with clean architectural boundaries.",
            "why_build_this": "Designing across multiple interacting modules teaches real architectural trade-offs and maintainability.",
            "difficulty": "advanced",
            "estimated_hours": 30,
            "skills_required": core_skills[3:],
            "technologies": techs,
            "learning_outcomes": [
                "Architect loosely coupled modules with clear interfaces",
                "Add asynchronous processing, caching, or real-time updates",
                "Profile bottlenecks and optimize hot execution paths",
            ],
            "prerequisites": [f"Persistent {clean_goal} services and automated testing"],
            "project_objectives": [
                "Implement end-to-end user workflows with clean error recovery",
                "Add observability logs, metrics, and configuration management",
                "Write comprehensive integration tests across modules",
            ],
            "expected_final_outcome": f"A robust, extensible {clean_goal} application demonstrating strong engineering judgment.",
            "depends_on_slugs": [p3_slug],
        },
        {
            "level_number": 5,
            "title": f"Production-Scale {clean_goal} Capstone System",
            "slug": p5_slug,
            "description": f"Ship a flagship, containerized, performance-benchmarked {clean_goal} system with automated CI/CD, security hardening, and full documentation.",
            "overview": f"Synthesize everything you learned in {clean_goal} into a production-ready capstone with automated pipelines, resilience testing, and clear architecture docs.",
            "why_build_this": f"Finishing and deploying a production-quality capstone proves end-to-end {clean_goal} mastery to yourself and employers.",
            "difficulty": "expert",
            "estimated_hours": 40,
            "skills_required": core_skills,
            "technologies": techs,
            "learning_outcomes": [
                "Containerize and deploy with repeatable CI/CD pipelines",
                "Benchmark latency, throughput, and reliability under load",
                "Document architecture decisions, trade-offs, and runbooks cleanly",
            ],
            "prerequisites": [f"All prior {clean_goal} roadmap milestones"],
            "project_objectives": [
                "Deliver an end-to-end production system with zero hardcoded secrets",
                "Add automated CI checks, health probes, and benchmarks",
                "Publish live demo + architectural deep-dive README",
            ],
            "expected_final_outcome": f"A portfolio-defining production {clean_goal} system.",
            "depends_on_slugs": [p4_slug],
        },
    ]

    return {
        "domain_name": clean_goal,
        "keywords": [clean_goal.lower()],
        "core_skills": core_skills,
        "levels": levels,
        "projects": projects,
    }
