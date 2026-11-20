# OpsCopilot Application (`opscopilot-app`)

> Full-stack enterprise web portal and multi-tenant API gateway for OpsCopilot, built with Bun, Express, Mongoose, and React 19.

---

## 🌟 Overview

`opscopilot-app` is the primary application monorepo for the **OpsCopilot** platform. It provides the authenticated user interface and API gateway handling multi-tenant workspace isolation, role-based access control (RBAC), document storage and deduplication, and secure inter-service communication with the dedicated [OpsCopilot AI Engine](https://github.com/<your-username>/OpsCopilot-ai).

### Key Highlights
- **Bun Monorepo Architecture:** Lightweight, ultra-fast workspace structure organizing client and server packages.
- **Multi-Tenant Workspace Isolation:** Strict per-tenant scoping ensuring enterprise data and document chunks remain securely segregated.
- **Document Management & Deduplication:** Multer-backed PDF storage with automatic SHA-256 hashing to prevent duplicate vector processing.
- **AI Microservice Gateway:** Built-in client layer (`aiEngine.client.js`) orchestrating document dispatch to the FastAPI / LangGraph CRAG pipeline.
- **Modern React 19 UI:** Built on Vite with client-side reactive state management.

---

## 🏗️ Monorepo Structure

```text
OpsCopilot-app/
├── apps/
│   ├── server/                  # Backend API Gateway (Express 5 on Bun)
│   │   ├── config/              # MongoDB & runtime environment settings
│   │   ├── controllers/         # Auth and document lifecycle controllers
│   │   ├── middleware/          # Tenant resolver, RBAC, Multer upload, Error handler
│   │   ├── models/              # Mongoose schemas (Document, Tenant, User)
│   │   ├── routes/              # Document and authentication REST routes
│   │   ├── services/            # AI Engine HTTP client proxy (aiEngine.client.js)
│   │   ├── storage/uploads/     # Local disk storage for uploaded PDFs
│   │   └── server.js            # Express server initialization & lifecycle
│   │
│   └── web/                     # Modern Frontend (React 19 + Vite)
│       ├── src/
│       │   ├── assets/          # Static assets & branding
│       │   ├── App.jsx          # Root application layout
│       │   └── main.jsx         # React DOM hydration
│       ├── package.json
│       └── vite.config.js
│
├── packages/
│   └── contracts/               # Shared TypeScript schemas and contract types
│
├── package.json                 # Monorepo workspace configuration
└── README.md
```

---

## 🛠️ Tech Stack

| Domain | Technology |
|---|---|
| **Runtime & Package Manager** | [Bun](https://bun.com) |
| **Backend Framework** | Express 5 |
| **Database & ODM** | MongoDB, Mongoose 9 |
| **File Processing** | Multer, SHA-256 Crypto Hashing |
| **Frontend Framework** | React 19, Vite |
| **Linting & Tooling** | Oxlint |

---

## 🚀 Getting Started

### Prerequisites
- [Bun](https://bun.com) (v1.1+ installed)
- MongoDB instance (local or Atlas)
- Running [OpsCopilot AI microservice](https://github.com/<your-username>/OpsCopilot-ai) on port 8000

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/<your-username>/OpsCopilot-app.git
   cd OpsCopilot-app
   ```

2. **Install all workspace dependencies:**
   ```bash
   bun install
   ```

3. **Configure Server Environment:**
   In `apps/server/`, configure your environment file (`config.env`):
   ```env
   PORT=5000
   NODE_ENV=development
   MONGO_URI="mongodb+srv://<username>:<password>@cluster0.mongodb.net/opscopilot"
   AI_ENGINE_URL="http://localhost:8000"
   JWT_SECRET="your_jwt_secret"
   ```

4. **Run the Entire Monorepo:**
   From the repository root:
   ```bash
   bun run dev
   ```
   Or run individual services:
   ```bash
   # Run only backend API gateway (port 5000)
   bun run dev:server

   # Run only React frontend (port 5173)
   bun run dev:web
   ```

---

## 🔗 Related Services
- **[OpsCopilot-ai](https://github.com/<your-username>/OpsCopilot-ai)**: Dedicated Python FastAPI service orchestrating LangGraph Corrective RAG (CRAG) and Atlas vector search.
