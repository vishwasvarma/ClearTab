# Run ClearTab Locally (Before Deploying)

This guide runs the full ClearTab app on your machine (frontend + backend + MongoDB).

## Prerequisites
- **Node.js** `>=20.19.0` or `>=22.12.0` (backend enforces this in `backend/package.json`)
- **npm** (comes with Node.js)
- **MongoDB**: either a local MongoDB install **or** a free MongoDB Atlas M0 connection string
- (Optional, for Google Sign-In) A Google OAuth 2.0 Web Client ID

## 1. Get the project
```bash
git clone <your-repo-url>
cd ClearTab
```
(If you already have the folder, just open a terminal in `D:\ClearTab`.)

## 2. Start the backend (API)
Open a terminal:

```bash
cd backend
npm install
```

Create `backend/.env` from the example and fill in values:
```bash
# Windows PowerShell
Copy-Item .env.example .env
```
Edit `backend/.env`:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/cleartab   # or your Atlas URI
JWT_SECRET=replace_with_a_long_random_secret
GOOGLE_CLIENT_ID=your_google_web_client_id.apps.googleusercontent.com
CLIENT_URL=http://localhost:5173
```

Run the API:
```bash
npm run dev
```
You should see `ClearTab server listening on port 5000`. Verify: open `http://localhost:5000/api/health` (should return `{"success":true,...}`).

> `MONGODB_URI` is required — the server exits if it is missing.

## 3. Start the frontend (React/Vite)
Open a **second** terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env` from the example:
```bash
# Windows PowerShell
Copy-Item .env.example .env
```
Edit `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api
VITE_GOOGLE_CLIENT_ID=your_google_web_client_id.apps.googleusercontent.com
```

Run the frontend:
```bash
npm run dev
```
Open the URL Vite prints (default `http://localhost:5173`).

## 4. Google Sign-In (optional but recommended)
Google login works only when a valid Web Client ID is configured in **both** env files (`GOOGLE_CLIENT_ID` in backend, `VITE_GOOGLE_CLIENT_ID` in frontend).
- In Google Cloud Console, create an OAuth 2.0 **Web application** client.
- Add `http://localhost:5173` to **Authorized JavaScript origins**.
- Email/password auth works without Google setup.

## 5. Quick local smoke test
1. Register a user (email/password) or sign in with Google.
2. Create a group and add a member by email.
3. Add an expense (equal or custom split) and confirm balances update.
4. Hit `http://localhost:5000/api/health` to confirm the API is up.

## 6. Useful commands
| Location | Command | What it does |
|---|---|---|
| `backend` | `npm run dev` | Start API with auto-reload (`node --watch`) |
| `backend` | `npm start` | Start API (no watch) |
| `backend` | `npm run test:settlement` | Run settlement math verification script |
| `frontend` | `npm run dev` | Start Vite dev server |
| `frontend` | `npm run build` | Production build to `frontend/dist` |
| `frontend` | `npm run preview` | Preview the production build locally |

## Common issues
- **Backend exits on start:** `MONGODB_URI` missing/invalid, or MongoDB not running.
- **CORS / network errors in browser:** ensure backend is running on port 5000 and `VITE_API_URL=http://localhost:5000/api`.
- **Google sign-in fails:** Client ID missing/mismatched, or `http://localhost:5173` not in authorized JavaScript origins.
- **Port in use:** change `PORT` in `backend/.env` and update `VITE_API_URL` to match.

Once everything works locally, follow `DEPLOYMENT.md` to deploy (Render + GitHub Pages + Atlas).
