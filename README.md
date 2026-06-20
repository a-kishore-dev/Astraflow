<h1 align="center">
  <img src="public/logos/logo.svg" alt="AstraFlow Logo" width="45" style="vertical-align: middle; margin-right: 8px;" />
  AstraFlow
</h1>

<p align="center">
  <b>A No-Code Agentic AI Platform for Scalable Workflow Automation and Operational Transparency.</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-000000?logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Prisma-2D3748?logo=prisma&logoColor=white" alt="Prisma" />
  <img src="https://img.shields.io/badge/tRPC-2596BE?logo=trpc&logoColor=white" alt="tRPC" />
  <img src="https://img.shields.io/badge/Inngest-grey?logo=inngest&logoColor=white" alt="Inngest" />
</p>

<br />

AstraFlow is an open-source, **n8n-like visual workflow orchestrator** optimized specifically for Agentic AI capabilities, semantic memory storage, and dynamic tool calling. Built with modern web technologies, it allows users to visually design, execute, and monitor complex, multi-agent AI workflows. By seamlessly bridging the gap between static rule-based automation and autonomous LLM reasoning, AstraFlow serves as a scalable foundation for modern AI workflows.

<div align="center">
  <img src="images/system_architecture.png" alt="AstraFlow System Architecture" width="800" style="max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);" />
</div>

### 🌐 Live Deployment
* **Web App:** [https://astraflow-gilt.vercel.app](https://astraflow-gilt.vercel.app)
* **Pro Execution:** Execution of complex workflows requires a **Pro Subscription** (managed securely via Polar). Upgrade your account on the dashboard.
* **Free Pro Access:** Use the coupon code **`[INSERT_COUPON_CODE_HERE]`** during checkout to get the Pro plan completely free!

---

## 📋 Table of Contents

1. [At a Glance](#-at-a-glance)
2. [Tech Stack](#️-tech-stack)
3. [Core Features & Concepts](#-core-features--concepts)
4. [System Architecture & Execution](#-system-architecture--execution)
5. [Supported Nodes](#-supported-nodes)
6. [Local Development Setup](#️-local-development-setup)
7. [Contributing](#-contributing)
8. [Project Contributors](#-project-contributors)

---

## ✨ At a Glance

* 🧩 **20+ built-in nodes** spanning triggers (Webhook, Stripe, Telegram, Google Forms...), actions (HTTP, Database, Slack...), and AI capabilities (Agent, RAG, Web Search)
* 🤖 **Multi-provider AI Agent** with pluggable LLM brains (OpenAI, Anthropic, Gemini), memory, and autonomous tool calling
* 🔗 **DAG-based execution engine** powered by Inngest — isolated, resilient, retriable node execution
* 📚 **Native RAG support** — upload a PDF, AstraFlow chunks, embeds, and lets the AI Agent query it via cosine similarity
* 🔐 **AES-256 encrypted credentials** stored at the database level, never exposed in plaintext
* 📊 **Real-time observability** — every node execution is tracked as Loading 🟡 / Success 🟢 / Error 🔴

---

## 🛠️ Tech Stack

AstraFlow is engineered for reliability, type-safety, and scale:

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router), React, Tailwind CSS, Jotai | UI framework, styling, and client-side state management |
| **Visual Canvas** | `@xyflow/react` (React Flow) | Drag-and-drop node editor and connection wiring |
| **API & Data** | tRPC, TanStack React Query | End-to-end type-safe APIs and client-side data fetching/caching |
| **Execution Engine** | Inngest | Reliable, step-based background jobs and DAG resolution |
| **Database & ORM** | PostgreSQL, Prisma ORM | Relational storage for workflows, credentials, and execution history |
| **AI & Embeddings** | Vercel AI SDK, LangChain | LLM orchestration, PDF parsing/chunking, and embedding generation |
| **Authentication** | Better Auth | OAuth & social logins |
| **Billing** | Polar | Pro subscription management |
| **Observability** | Sentry | Error tracking across frontend and backend |

---

## ✨ Core Features & Concepts

### 1. Visual Node-Based Editor (n8n-like)
Workflows are built visually by drag-and-dropping nodes and connecting handles. The interactive canvas makes it easy for both technical and non-technical users to build complex automation pipelines.

**Telegram → Anthropic → Slack Notification Pipeline:**
<img src="images/canvas_telegram_slack.png" alt="Telegram to Slack Workflow Canvas" width="800" style="max-width: 100%; height: auto; border-radius: 8px; margin-top: 8px; margin-bottom: 16px;" />

A Telegram message triggers the workflow, an Anthropic node (`claude-4.5-sonnet`) generates a response, and the result is posted to Slack.

**Parallel Fan-Out (Google Forms → Enrichment → Email & Telegram):**
<img src="images/canvas_parallel_execution.png" alt="Parallel Execution Workflow" width="800" style="max-width: 100%; height: auto; border-radius: 8px; margin-top: 8px; margin-bottom: 16px;" />

A Google Form submission triggers an HTTP Request to enrich the payload, feeds it through an OpenAI node, and fans the result out in parallel to both an Email node and a Telegram node — demonstrating AstraFlow's support for branching, multi-destination workflows.

### 2. Context Collaboration System & Handlebars
Unlike standard platforms with hardcoded inputs, AstraFlow nodes collaborate through a **shared execution context** powered by **Handlebars templating**.
* **Dynamic Variables:** Trigger nodes populate initial variables (e.g., `webhookData`, `stripeEventData`). Every subsequent node can access these using Handlebars syntax.
* **Accumulated Context:** Each executed node registers its output back into the shared context. Data flows seamlessly from the trigger to the final action.

<details>
<summary><strong>💡 Click to see a concrete example of Context Flow</strong></summary>

Imagine a workflow triggered by a **Stripe Payment** that sends an email, logs to a database, uses an AI Agent to write a custom Slack message, and sends it.

1. **Stripe Trigger Output:**
   `context.stripeEventData` = `{ customerId: "cus_123", amount: 1000 }`
2. **Email Node Input:**
   To: `{{stripeEventData.customerEmail}}` | Subject: `Payment of ${{stripeEventData.amount}} received!`
3. **Database Node Input:**
   Query: `INSERT INTO payments (id, amount) VALUES ('{{stripeEventData.customerId}}', {{stripeEventData.amount}})`
4. **AI Agent Node Input:**
   Goal: `Write a fun Slack celebration message for a ${{stripeEventData.amount}} payment.`
   Output: `context.agentResult.output` = `"🎉 Woohoo! A $1000 payment just landed!"`
5. **Slack Node Input:**
   Message: `{{agentResult.output}}`
</details>

### 3. AI Agent Node & Multi-Color Terminals
The AI Agent Node shifts AstraFlow from standard automation to **agentic reasoning**. Instead of traditional form field configurations, the agent relies on a unique visual wiring system with three dedicated terminals:

<img src="images/agent_workflow.png" alt="AI Agent Terminal Wiring System" width="600" style="max-width: 100%; height: auto; border-radius: 8px; margin-top: 8px; margin-bottom: 16px;" />

* 🔵 **Chat Model (required):** Connect a model provider node (OpenAI, Anthropic, Gemini) to determine the agent's brain dynamically.
* 🟣 **Memory:** Connect a Memory node to persist/retrieve short-term workflow state or long-term, vector-searched memories.
* 🟢 **Services:** Wire tool nodes (HTTP, PostgreSQL, Serper Search, PDF RAG) that the AI can invoke autonomously via function calling until its goal is met.

### 4. Semantic Search & RAG (PDF Tool)
AstraFlow natively supports Retrieval-Augmented Generation. Upload PDFs, which the system automatically parses (`pdf-parse`), chunks, and embeds into vector format. The AI Agent can utilize these documents as a Service/tool via cosine similarity searches.

### 5. Secure Credentials & Observability
* **Encryption:** Manage your API keys securely. All external credentials (OpenAI, Stripe, SMTP) are stored using database-level **AES-256 encryption**.
* **Observability:** AstraFlow logs every node execution status (Loading 🟡, Success 🟢, Error 🔴) in real-time, providing high operational transparency and making debugging non-deterministic AI outputs easy.

<img src="images/create_credential_dialog.png" alt="Secure Credentials Dialog" width="600" style="max-width: 100%; height: auto; border-radius: 8px; margin-top: 8px; margin-bottom: 16px;" />

---

## 🚀 System Architecture & Execution

AstraFlow is designed as a layered, modular, DAG-based framework built for reliability and scale. Requests from the **Client Layer** (Next.js UI) pass through a **tRPC API layer** responsible for authentication, access control, and input validation. Validated execution requests are handed to the **Execution & Runtime Engine**, which:

1. Enqueues the request on a **Background Job Queue** (Inngest's `ingest` step)
2. Resolves the workflow graph into an execution order via the **DAG Resolver** (topological sort)
3. Looks up the correct handler for each node type from the **Executor Registry**
4. Builds a per-run **Execution Context** that accumulates each node's output as the workflow progresses

The **Execution Context** is then dispatched to **Node Executors**, which read/write workflow and credential state in **PostgreSQL** and call out to **External Systems** — LLM providers, Slack/Discord, Stripe, Google Forms, and other third-party APIs. Errors at any layer are captured by **Sentry** for centralized error tracking, and status updates flow back to the client in real time.

<img src="images/workflow_sequence_diagram.png" alt="Workflow Execution Sequence Diagram" width="750" style="max-width: 100%; height: auto; border-radius: 8px; margin-top: 8px; margin-bottom: 16px;" />

**End-to-end request flow:**

| # | Step | Description |
|---|------|-------------|
| 1–4 | **Save** | The user edits a workflow in the Next.js UI; the backend persists the workflow graph to PostgreSQL and confirms the save. |
| 5–8 | **Trigger** | The user runs the workflow; the backend publishes an execute event to Inngest, which begins executing nodes in topological order. |
| 9–11 | **Execute** | Each node reads/writes data as needed, results are saved to the database, and status/output is streamed back to the UI. |
| 12–16 | **Inspect** | The user opens the execution history; the backend queries records by user/workflow and returns full status and output details. |

### Database Schema (ERD)
<img src="images/database_er_diagram.jpg" alt="AstraFlow Database Schema ERD" width="500" style="max-width: 100%; height: auto; border-radius: 8px; margin-top: 8px;" />

The schema centers on a `Workflow`, composed of `Node` and `Connection` records (`fromNodeId` → `toNodeId`, with `fromOutput`/`toInput` ports). Each `Workflow` and `Credential` belongs to a `User`, and every run is recorded in `Execution` for full auditability. `Account` and `Session` support Better Auth's OAuth flows.

---

## 🧩 Supported Nodes

| Category | Node Name | Dynamic Inputs (Handlebars) | Context Output | UI Handle |
| :--- | :--- | :--- | :--- | :--- |
| **Triggers** | Manual, Webhook, Email, Telegram, Airbnb, Stripe, Google Forms | *N/A (Entry points)* | `webhookData`, `stripeEventData`, etc. | Standard |
| **Actions** | HTTP Request | `endpoint`, `body` | `httpResponse` | Standard |
| | Database Query | PostgreSQL `query` template | `queryResult` | Standard |
| | Email | `to`, `subject`, `body` | `emailResult` | Standard |
| | Telegram, WhatsApp, Discord, Slack | Chat IDs, Webhooks, Message templates | `slackResult`, `whatsappResult`, etc. | Standard |
| | Memory Node | `key`, `value` templates | `memoryResult` | 🟣 Purple |
| | Decision Node | Conditions list, Logic Mode | `decisionResult` | Split True/False |
| **AI** | **AI Agent Node** | `goal` template + Wired Terminals | `agentResult` | Multi-color |
| | OpenAI / Anthropic / Gemini | Model Selection, System Prompt | *Provides Chat Model context* | 🔵 Blue |
| | PDF Tool (RAG) | Document selector, Query, topK | `pdfResult` | 🟢 Green (Services) |
| | Serper Web Search | Query, Results Count | `serperResult` | 🟢 Green (Services) |

---

## ⚙️ Local Development Setup

### 1. Prerequisites
- [ ] **Node.js** v18 or higher
- [ ] **PostgreSQL** database (local or hosted)
- [ ] **Inngest** Dev Server (runs locally during development)
- [ ] **ngrok** (or similar tunnel) for testing webhook-based triggers (Stripe, Telegram, Google Forms) against `localhost`

### 2. Environment Variables
Create a `.env` file in the root directory based on the following template:

```env
# Database & Auth
DATABASE_URL="postgresql://user:password@host:port/dbname?sslmode=require"
BETTER_AUTH_SECRET="your-better-auth-secret"
BETTER_AUTH_URL="http://localhost:3000"

# LLM Providers
GOOGLE_GENERATIVE_AI_API_KEY="your-gemini-api-key"
OPENAI_API_KEY="your-openai-api-key"
ANTHROPIC_API_KEY="your-anthropic-api-key"

# External Integrations
SENTRY_AUTH_TOKEN="your-sentry-auth-token"
POLAR_ACCESS_TOKEN="your-polar-access-token"
POLAR_SUCCESS_URL="http://localhost:3000"
NGROK_URL="your-ngrok-tunnel-subdomain.ngrok-free.dev"

# Database Encryption Key (Must be exactly 32 characters for AES-256)
ENCRYPTION_KEY="your-32-character-secure-secret-key"

# SMTP Configuration (For Email Nodes)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-gmail-app-password"
SMTP_FROM="noreply@astraflow.com"

# OAuth Credentials
GITHUB_CLIENT_ID="your-github-client-id"
GITHUB_CLIENT_SECRET="your-github-client-secret"
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
```

> ⚠️ **Security note:** Never commit a real `.env` file. `ENCRYPTION_KEY` must be exactly 32 characters — this key encrypts every stored credential at rest, so losing or rotating it without a migration plan will make existing credentials unrecoverable.

### 3. Installation & Setup
Install dependencies, generate the Prisma client, and push the schema to your database:

```bash
npm install
npx prisma generate
npx prisma db push
```

### 4. Start Development Servers
AstraFlow uses `mprocs` to run the Next.js frontend, Inngest Dev Server, and an ngrok tunnel concurrently:

```bash
npm run dev:all
```
*Alternatively, run them in separate terminal windows:*
* Next.js App: `npm run dev` (http://localhost:3000)
* Inngest Dashboard: `npm run inngest:dev` (http://localhost:8288)
* Ngrok Tunnel: `npm run ngrok:dev`

---

## 🤝 Contributing

We welcome contributions! If you'd like to add a new Node, improve the visual canvas, or fix a bug:
1. Fork the repository.
2. Create a new feature branch (`git checkout -b feature/amazing-new-node`).
3. Commit your changes.
4. Push to the branch and open a Pull Request.

---

## 🎓 Project Contributors

* **Kishore A** ([a.kishore.dev@gmail.com](mailto:a.kishore.dev@gmail.com))
* **Mohamed Siddiqh M A** ([mohamedsiddiqh2004@gmail.com](mailto:mohamedsiddiqh2004@gmail.com))
* **Sabarinathan P** ([sabarinathan18p@gmail.com](mailto:sabarinathan18p@gmail.com))
* **Mohanraj C** ([mohanrajc840@gmail.com](mailto:mohanrajc840@gmail.com))

---
*Built with ❤️ for the open-source automation community.*
