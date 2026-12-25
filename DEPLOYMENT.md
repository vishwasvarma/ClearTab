# ClearTab — Deployment Guide

This guide covers deploying ClearTab as:
- **Frontend:** GitHub Pages
- **Backend:** Render (Node web service) — or any Node-compatible host
- **Database:** MongoDB Atlas
- **Auth:** Google Cloud Console (OAuth 2.0)

> **Current repo status:** this repository currently contains the **backend (`backend/`) only**. The frontend must be added (recommended: React + Vite in a `frontend/` folder) before the GitHub Pages step. The steps below include the exact code/config changes required for both backend and frontend.

---

## 0. Pre-deploy checklist (do these in code)

### 0.1 Backend (already in repo / verify)
- [x] `backend/server.js` reads port from `process.env.PORT` and binds it (Render provides `PORT`).
- [x] `backend/server.js` uses `CLIENT_URL` env (comma-separated) for CORS — **already updated**.
- [x] `backend/.env.example` documents required env vars — **already updated**.
- [x] Secrets are not committed (`.gitignore` ignores `.env`, `node_modules/`).
- [x] MongoDB connection uses `process.env.MONGODB_URI` (`backend/config/db.js`).
- [x] Google auth uses `process.env.GOOGLE_CLIENT_ID` (`backend/controllers/authController.js`).
- [x] JWT uses `process.env.JWT_SECRET` (`backend/utils/generateToken.js`, `backend/middleware/authMiddleware.js`).

**Backend env vars you must set on the host (Render):**
| Variable | Example / notes |
|---|---|
| `PORT` | Provided by Render automatically (do not hardcode) |
| `MONGODB_URI` | Atlas connection string (see section 2) |
| `JWT_SECRET` | Long random secret (32+ bytes hex) |
| `GOOGLE_CLIENT_ID` | `xxxxxxxxxxxx-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.apps.googleusercontent.com` |
| `CLIENT_URL` | `https://<your-github-username>.github.io/<repo-name>` (comma-separate if multiple) |
| `NODE_ENV` | `production` (optional but recommended) |

### 0.2 Frontend code changes required (when you add the frontend)
Create the frontend as `frontend/` (Vite + React recommended):
```bash
cd D:\ClearTab
npm create vite@latest client -- --template react
cd frontend
npm install
```

Then apply these changes:

1. **API base URL (do NOT hardcode localhost in production).**  
   Create `frontend/.env.example`:
   ```env
   VITE_API_URL=http://localhost:5000/api
   VITE_GOOGLE_CLIENT_ID=your_google_web_client_id.apps.googleusercontent.com
   ```
   Create `frontend/.env` for local dev with the same values (real Google client ID).
   In your API client (e.g. `frontend/src/api.js`), use:
   ```js
   const API_BASE_URL = import.meta.env.VITE_API_URL;
   export default API_BASE_URL;
   ```
   Use `API_BASE_URL` for all fetch/axios calls (e.g. `${API_BASE_URL}/auth/login`).

2. **Google Sign-In client ID (frontend).**  
   Use `import.meta.env.VITE_GOOGLE_CLIENT_ID` in your Google OAuth provider/button setup (e.g. `@react-oauth/google`'s `GoogleOAuthProvider clientId={...}`).
   The backend verifies the ID token against `GOOGLE_CLIENT_ID` — **both must be the same Web OAuth Client ID**.

3. **Vite base path for GitHub Pages (repo-name subpath).**  
   Edit `frontend/vite.config.js`:
   ```js
   import { defineConfig } from 'vite'
   import react from '@vitejs/plugin-react'

   export default defineConfig({
     plugins: [react()],
     // IMPORTANT: set to '/<repo-name>/' for GitHub Pages project sites
     base: '/ClearTab/',
   })
   ```
   > If you deploy to a user site (`<user>.github.io`) or a custom domain, use `base: '/'`.

4. **SPA routing on GitHub Pages (React Router).**  
   If you use React Router, add `frontend/public/404.html` that redirects to `index.html` (SPA fallback) OR use `HashRouter` instead of `BrowserRouter`. `HashRouter` is the lowest-friction option for GitHub Pages:
   ```js
   import { HashRouter } from 'react-router-dom';
   // <HashRouter>...</HashRouter>
   ```

5. **Auth header.**  
   Send the JWT on protected requests:
   ```js
   Authorization: `Bearer ${token}`
   ```

6. **Production frontend env (GitHub Actions / build time).**  
   When building for Pages, provide:
   ```env
   VITE_API_URL=https://<your-render-service>.onrender.com/api
   VITE_GOOGLE_CLIENT_ID=xxxxxxxxxxxx-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.apps.googleusercontent.com
   ```
   (Vite inlines `VITE_*` at build time.)

7. **Do not commit** `frontend/.env` (only commit `frontend/.env.example`). Ensure root `.gitignore` covers it (see section 0.3).

### 0.3 .gitignore (confirm/update)
Root `.gitignore` should include (already ignores most):
```
node_modules/
.env
.env.local
dist/
.DS_Store
*.log
frontend/.env
frontend/.env.local
backend/.env
```
> Current root `.gitignore` already ignores `.env`/`.env.local` globally; adding the explicit frontend/server lines is harmless and clearer.

---

## 1. MongoDB Atlas (Database)

1. **Create account / project**
   - Go to https://www.mongodb.com/cloud/atlas and sign in.
   - Create a Project (e.g. `ClearTab`).

2. **Create a cluster**
   - `Build a Database` → choose **M0 (Free)** (or higher).
   - Pick a region close to your Render region.
   - Name it (e.g. `cleartab-cluster`).

3. **Create a database user**
   - `Database Access` → `Add New Database User`.
   - Authentication: Password.
   - Username/password: generate a strong password (URL-encode special chars if any).
   - Role: `Read and write to any database` (or least-privilege for `cleartab`).
   - Save the username/password securely.

4. **Allow network access**
   - `Network Access` → `Add IP Address`.
   - For Render (dynamic IPs) use `0.0.0.0/0` (allow from anywhere) **and** rely on strong DB credentials + TLS. (For stricter setups, use Render static outbound IPs / VPC peering on paid plans.)
   - For local dev, also add your current IP.

5. **Get the connection string**
   - `Database` → `Connect` → `Drivers` → Node.js.
   - Copy the URI, e.g.:
     ```
     mongodb+srv://<username>:<password>@cleartab-cluster.xxxxx.mongodb.net/cleartab?retryWrites=true&w=majority&appName=ClearTab
     ```
   - Replace `<username>`, `<password>`. Set the DB name to `cleartab` (the `/cleartab` path).
   - This value becomes `MONGODB_URI` on Render and in your local `backend/.env`.

6. **Verify locally against Atlas (optional but recommended)**
   - Put the Atlas URI into `backend/.env` as `MONGODB_URI` and run `npm run dev` from `backend/`. Confirm `MongoDB connected:` log shows the Atlas host.

---

## 2. Google Cloud Console (OAuth 2.0)

1. **Create/select a project**
   - Go to https://console.cloud.google.com/
   - Create a project (e.g. `ClearTab`).

2. **Configure OAuth consent screen**
   - `APIs & Services` → `OAuth consent screen`.
   - User type: `External` (for public) or `Internal` (workspace-only).
   - Fill App name (`ClearTab`), support email, developer contact.
   - Scopes: default `email`, `profile`, `openid` are sufficient.
   - Add test users while in "Testing" mode (or publish the app for production).

3. **Create OAuth 2.0 Client ID (Web application)**
   - `APIs & Services` → `Credentials` → `Create Credentials` → `OAuth client ID`.
   - Application type: **Web application**.
   - Name: `ClearTab Web`.
   - **Authorized JavaScript origins** (add all that apply):
     - `http://localhost:5173` (local Vite dev)
     - `http://127.0.0.1:5173` (local alt)
     - `https://<your-github-username>.github.io` (GitHub Pages origin)
     - `https://<your-render-service>.onrender.com` (only needed if you ever serve pages from backend; not required for API-only)
   - **Authorized redirect URIs**:
     - Not required for the Google Identity Services (ID token / popup) flow used by `google-auth-library` verification on the backend. If you use the redirect flow, add your app URLs (e.g. `http://localhost:5173`, `https://<your-github-username>.github.io/ClearTab/`).
   - Create and copy the **Client ID**.

4. **Where the Client ID goes**
   - Backend (Render env + local `backend/.env`): `GOOGLE_CLIENT_ID=<client-id>`
   - Frontend (build env + local `frontend/.env`): `VITE_GOOGLE_CLIENT_ID=<client-id>`
   - **Must be the same value.** The frontend obtains a Google ID token; the backend verifies it with `google-auth-library` using this audience.

5. **If you change domains later**
   - Update Authorized JavaScript origins in Google Cloud Console.
   - Update `CLIENT_URL` on Render.
   - Rebuild/redeploy frontend with the correct `VITE_API_URL`.

---

## 3. Backend on Render

1. **Push code to GitHub** (repo already exists: `https://github.com/vishwasvarma/ClearTab.git`).
   - Make sure `.env` is NOT committed.

2. **Create a Render Web Service**
   - Go to https://render.com → `New` → `Web Service`.
   - Connect your GitHub repo (`vishwasvarma/ClearTab`).

3. **Service settings**
   | Setting | Value |
   |---|---|
   | Name | `cleartab-api` (or your choice) |
   | Region | close to Atlas |
   | Branch | `main` |
   | Root Directory | `backend` |
   | Runtime | `Node` |
   | Build Command | `npm install` |
   | Start Command | `npm start` |
   | Instance Type | Free (or paid) |

4. **Environment variables (Render dashboard → Environment)**
   - `MONGODB_URI` = your Atlas URI
   - `JWT_SECRET` = long random secret
   - `GOOGLE_CLIENT_ID` = your Google Web client ID
   - `CLIENT_URL` = `https://vishwasvarma.github.io/ClearTab` (your real Pages URL; comma-separate if you also want localhost for testing)
   - `NODE_ENV` = `production`

5. **Deploy**
   - Click Create/Deploy. Watch logs for `MongoDB connected` and `ClearTab server listening on port ...`.
   - Note your backend URL, e.g. `https://cleartab-api.onrender.com`.

6. **Verify**
   ```bash
   curl https://cleartab-api.onrender.com/api/health
   ```
   Expect: `{"success":true,"message":"ClearTab API is running",...}`

7. **Render free-tier note**
   - Free instances spin down on inactivity; first request after idle may be slow (cold start). This is normal.

### Code change needed if you use a different host
- Ensure the host provides `PORT` (Render does). No code change needed.
- If host requires binding to `0.0.0.0`, `app.listen(PORT)` is sufficient (default). No change needed.

---

## 4. Frontend on GitHub Pages

> Follow this after the `frontend/` frontend exists and builds locally.

1. **Confirm Vite base path**
   - In `frontend/vite.config.js`, set `base: '/ClearTab/'` (must match the repo name / Pages path).

2. **Create production env for build**
   - Do NOT commit secrets. For GitHub Actions, store values as repo secrets/variables and write a `.env.production` during build (see workflow below).
   - Required at build time:
     - `VITE_API_URL=https://cleartab-api.onrender.com/api`
     - `VITE_GOOGLE_CLIENT_ID=<your-google-client-id>`

3. **Add GitHub Actions workflow** (create `/.github/workflows/deploy-pages.yml`):
   ```yaml
   name: Deploy Frontend to GitHub Pages

   on:
     push:
       branches: [main]
     workflow_dispatch:

   permissions:
     contents: read
     pages: write
     id-token: write

   concurrency:
     group: pages
     cancel-in-progress: true

   jobs:
     build:
       runs-on: ubuntu-latest
       defaults:
         run:
           working-directory: frontend
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with:
             node-version: 20
             cache: npm
             cache-dependency-path: frontend/package-lock.json
         - run: npm ci
         - name: Build
           run: npm run build
           env:
             VITE_API_URL: ${{ secrets.VITE_API_URL }}
             VITE_GOOGLE_CLIENT_ID: ${{ secrets.VITE_GOOGLE_CLIENT_ID }}
         - uses: actions/upload-pages-artifact@v3
           with:
             path: frontend/dist

     deploy:
       needs: build
       runs-on: ubuntu-latest
       environment:
         name: github-pages
         url: ${{ steps.deployment.outputs.page_url }}
       steps:
         - id: deployment
           uses: actions/deploy-pages@v4
   ```

4. **Add GitHub repo secrets**
   - Repo → `Settings` → `Secrets and variables` → `Actions` → `New repository secret`:
     - `VITE_API_URL` = `https://cleartab-api.onrender.com/api`
     - `VITE_GOOGLE_CLIENT_ID` = your Google Web client ID

5. **Enable GitHub Pages**
   - Repo → `Settings` → `Pages`.
   - Source: **GitHub Actions**.

6. **Push to `main`**
   - The workflow builds `frontend/` and deploys `frontend/dist`.
   - Your site will be at: `https://vishwasvarma.github.io/ClearTab/`

7. **Update backend CORS after you know the real Pages URL**
   - In Render env, set:
     ```
     CLIENT_URL=https://vishwasvarma.github.io/ClearTab
     ```
   - (The server accepts comma-separated origins; include localhost too if you want local frontend to hit prod API: `http://localhost:5173,https://vishwasvarma.github.io/ClearTab` — but prefer local API for local dev.)

8. **Update Google Cloud authorized origins**
   - Add `https://vishwasvarma.github.io` to Authorized JavaScript origins (see section 2).

---

## 5. Post-deploy verification

- [ ] `GET https://<render>/api/health` returns success.
- [ ] Frontend loads at `https://vishwasvarma.github.io/ClearTab/`.
- [ ] Register/login with email+password works.
- [ ] Google sign-in works (no origin mismatch / token audience errors).
- [ ] Create group, add member by email, add expense, view balances/settlements.
- [ ] Browser devtools Network tab shows requests going to `https://<render>/api/...` (not localhost).
- [ ] No CORS errors in console.

## 6. Common issues

| Symptom | Fix |
|---|---|
| CORS error in browser | Ensure `CLIENT_URL` on Render exactly matches the frontend origin (scheme + host, no trailing slash mismatch issues; we compare origins). Redeploy/restart Render after env change. |
| Google sign-in "origin not allowed" | Add `https://vishwasvarma.github.io` to Google OAuth Authorized JavaScript origins. |
| Google token verification fails on backend | `GOOGLE_CLIENT_ID` on Render must match the frontend's client ID. |
| 401 on API calls | Missing/expired JWT; ensure frontend sends `Authorization: Bearer <token>`. |
| MongoDB connection fails on Render | Check Atlas IP allowlist (`0.0.0.0/0` for Render), correct user/password, and URI encoding. |
| GitHub Pages shows blank page / 404 assets | `vite.config.js` `base` must be `'/ClearTab/'` (repo name). Rebuild. |
| Client-side routes 404 on refresh | Use `HashRouter` or add SPA `404.html` fallback. |
| Render cold start delays | Expected on free tier; first request wakes the service. |

## 7. Local + deployed config summary

**Local (`backend/.env`):**
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/cleartab
JWT_SECRET=<local-secret>
GOOGLE_CLIENT_ID=<same-google-client-id>
CLIENT_URL=http://localhost:5173
```

**Local (`frontend/.env`):**
```env
VITE_API_URL=http://localhost:5000/api
VITE_GOOGLE_CLIENT_ID=<same-google-client-id>
```

**Render (backend env):**
```env
MONGODB_URI=mongodb+srv://.../cleartab?...
JWT_SECRET=<strong-production-secret>
GOOGLE_CLIENT_ID=<same-google-client-id>
CLIENT_URL=https://vishwasvarma.github.io/ClearTab
NODE_ENV=production
```

**GitHub Actions secrets (frontend build):**
```env
VITE_API_URL=https://cleartab-api.onrender.com/api
VITE_GOOGLE_CLIENT_ID=<same-google-client-id>
```




