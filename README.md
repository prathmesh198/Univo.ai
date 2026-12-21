# UNIVO.AI — Collaborative Team Workspace

Simple, clean, deployment-ready full-stack implementation of **UNIVO.AI**:
- **Frontend**: React + TypeScript + Vite + Socket.IO Client (`univo-ai/`)
- **Backend**: Python + FastAPI + SQLAlchemy + PyMySQL + Python-SocketIO (`Backend/`)
- **File Upload & Storage**: Dockerized MinIO S3 Object Storage (with local `Backend/uploads/` fallback when running without Docker)
- **AI Module**: Stubbed cleanly at `Backend/routes/ai.py` (`POST /api/ai/ask`) for integration by the AI team.

## Core Capabilities
1. **Authentication & Profiles** (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/profile`) with Argon2id password hashing and JWT tokens.
2. **Teams & Projects** (`/api/teams`, `/api/projects`, `/api/tasks`, `/api/teams/{id}/exit`, `/api/projects/{id}/exit`) where the creator is automatically the Team Leader.
3. **Folder-Level RBAC Permissions** (`/api/folders/{id}/permissions`) enforced on the backend for `view`, `upload`, `edit`, `delete`, and `create_folder`.
4. **Versioned File Uploads & Safe ZIP Archives** (`/api/uploads/upload`, `/api/archives/upload`):
   - Immutable versions (`v1`, `v2`, ...) with SHA-256 checksums and one-click restore.
   - Zip-slip path traversal protection, symlink checks, entry/size/compression limits, diff manifest (`added`, `changed`, `unchanged`, `removed`), and ZIP restore.
5. **Change Requests & Approval Workflow** (`/api/change-requests/{id}/approve|reject`).
6. **Real-Time Socket.IO** (`Backend/socket_manager.py`): Live monochrome WhatsApp-style team chat with sender names, typing indicators, upload progress broadcasts, and instant user notifications.

## Option 1: Deploy with Docker Compose (Recommended)
1. Copy `.env.example` to `.env` and replace all placeholder passwords/secrets:
   ```bash
   cp .env.example .env
   ```
2. Build and start all services (MySQL, MinIO file storage, FastAPI + Socket.IO backend, Nginx frontend):
   ```bash
   docker compose up -d --build
   ```
3. Endpoints:
   - Frontend: `http://localhost:3000`
   - Backend API & Socket.IO: `http://localhost:8000`
   - Health Check: `http://localhost:8000/health`
   - MinIO Object Storage Console: `http://localhost:9001`

## Option 2: Deploy Frontend on Vercel + Backend on Render
1. **Backend on Render** (uses `render.yaml` or manual Web Service):
   - **Root Directory**: `Backend`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn app:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips='*'`
   - **Health Check Path**: `/health`
   - **Environment Variables**:
     - `APP_ENV=production`
     - `DATABASE_URL=mysql+pymysql://<user>:<password>@<mysql-host>:<port>/<db>` (e.g. Aiven / Railway / TiDB / RDS MySQL)
     - `JWT_SECRET=<long-random-secret>`
     - `CORS_ORIGINS=https://<your-project>.vercel.app`
     - Optional S3/MinIO object storage (`STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`, `STORAGE_SECURE=true`), or attach a Render Persistent Disk and set `LOCAL_UPLOAD_DIR=/var/data/uploads`.
2. **Frontend on Vercel** (uses `univo-ai/vercel.json` for React Router SPA routes):
   - **Root Directory**: `univo-ai`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Environment Variables**:
     - `VITE_API_URL=https://<your-render-backend>.onrender.com`
     - `VITE_SOCKET_URL=https://<your-render-backend>.onrender.com`

## Option 3: Run Locally (Without Docker)
1. Start Backend:
   ```bash
   cd Backend
   .\venv\Scripts\python.exe -m uvicorn app:app --reload --port 8000
   ```
2. Start Frontend:
   ```bash
   cd univo-ai
   npm run dev
   ```
   Open `http://localhost:5173`.
