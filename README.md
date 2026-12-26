# ClearTab

Shared roommate & trip expense splitter (Mini-Splitwise) built with the MERN stack.

## 1. Project Description & Live Links

**Problem.** Shared expenses across roommates or trips get messy fast: people lose track of who paid, who owes whom, and how to settle without awkward manual math.

**ClearTab** solves this by letting users create shared groups, invite members by Gmail/email, log expenses with equal or custom splits, view live net balances, and settle debts with one click. Invited members are auto-linked to the group when they sign in with the same email (no SMTP invite server required).

- **GitHub Repository:** https://github.com/vishwasvarma/ClearTab

## 2. Core Features

- **Google Sign-In & Email/Password auth:** Google ID token sign-in via `@react-oauth/google` with backend verification using `google-auth-library`; local email/password auth with `bcryptjs` hashing and JWT (`Authorization: Bearer <token>`).
- **Owner-managed group sharing:** The group creator is the owner. Only the owner can invite/remove members or delete a group. Members are invited by Gmail/email and are auto-linked when they register/sign in with the same email.
- **Expense logging (Equal + Custom splits):** Add expenses with category/date, split equally (rounding-safe integer-cents math) or with a custom per-member split (validated against group members and total).
- **Live balances & debt simplification:** Per-member net balances, minimum-transaction settlement suggestions ("Who Owes Whom") using a greedy two-pointer algorithm, and one-click **Settle Up** (records a Settlement expense).
- **Interactive dark-theme UI:** Zinc/slate dark UI with search, category filter pills, toast notifications (no browser alert/confirm), skeleton loaders, live remaining-amount bar for custom splits, and a Render cold-start banner.

## 3. Technologies Used & Application Architecture

### Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 (Vite), Tailwind CSS, React Router (`HashRouter`), Axios, `@react-oauth/google`, lucide-react |
| Backend | Node.js, Express.js, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `google-auth-library`, `cors`, `dotenv` |
| Database | MongoDB (local) / MongoDB Atlas M0 (`cleartab`) |
| Auth | Google OAuth 2.0 ID token verification + Email/Password JWT |
| Deployment | GitHub Pages (frontend), Render Web Service (backend), MongoDB Atlas |

### Folder Structure (actual)

```text
ClearTab/
  .gitignore
  README.md
  local_run.md
  backend/                     # Express REST API (Render)
    .env.example
    package.json
    server.js                  # app entry, CORS, routes, health check
    config/
      db.js                    # MongoDB connection
    controllers/
      authController.js
      groupController.js
      expenseController.js
    middleware/
      authMiddleware.js        # Bearer JWT protect middleware
      errorHandler.js
    models/
      User.js
      Group.js
      Expense.js
    routes/
      authRoutes.js
      groupRoutes.js
      expenseRoutes.js
    services/
      settlementService.js     # pure split/balance/simplification math
      linkInvites.js           # auto-links pending invites by email
    scripts/
      verifySettlement.js      # settlement math verification script
    utils/
      ApiError.js
      asyncHandler.js
      generateToken.js
      validators.js
  frontend/                    # React + Vite app (GitHub Pages)
    .env.example
    index.html
    package.json
    vite.config.js             # base: './' for GitHub Pages
    tailwind.config.js
    postcss.config.js
    public/
      1.login.png
      2.dashborad.png
      3.expenses.png
    src/
      main.jsx                 # GoogleOAuthProvider + HashRouter + contexts
      App.jsx                  # routes
      api.js                   # Axios instance (VITE_API_URL) + Bearer token
      index.css
      utils.js
      context/
        AuthContext.jsx        # JWT persistence, /auth/me bootstrap, 401 logout
        ToastContext.jsx
      components/
        ProtectedRoute.jsx
      pages/
        LoginPage.jsx
        HomePage.jsx
        GroupDetailPage.jsx
```

### MongoDB Schemas & Settlement Logic

- **User** (`backend/models/User.js`): `name`, unique lowercase `email`, optional `passwordHash` (local), optional `googleId`/`avatar` (Google), `authProvider` (`google|local|both`), timestamps. `passwordHash` is removed from JSON output.
- **Group** (`backend/models/Group.js`): `name`, `description`, `ownerId` (ref `User`), `members[]` = `{ email (lowercase), name, userId? (ref User, null until linked), role (owner|member) }`, timestamps.
- **Expense** (`backend/models/Expense.js`): `groupId` (indexed, ref `Group`), `title`, `amount` (>= 0.01), `paidByEmail`, `splitType` (`equal|custom`), `splits[]` = `{ email, amount }`, `category` (`Food|Travel|Stay|Utilities|Other|Settlement`), `isSettlement` (bool), `createdBy` (ref `User`), `date`, timestamps.

**Settlement / debt simplification** (`backend/services/settlementService.js`, pure logic, no Express/Mongoose):
- `splitEqual(amount, emails)`: converts to integer cents, divides evenly, distributes leftover cents one-by-one (e.g., `100 / 3 -> 33.34, 33.33, 33.33`, sum stays exact).
- `validateCustomSplit(amount, splits, allowedEmails)`: rejects non-members, duplicates, non-positive amounts, and totals that don't match within `0.01`.
- `calculateNetBalances(members, expenses)`: credits the payer and debits each split share; positive = gets back, negative = owes. Settlement expenses are included so settled debts zero out.
- `simplifyDebts(balances)`: greedy two-pointer (largest debtor vs largest creditor) to produce minimal transfer rows; ignores dust < `0.01`.

### REST API Endpoints

Base URL: `/api` (health: `GET /api/health`, public)

| Method | Path | Auth / Role | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Health check (`uptime`, status message) |
| POST | `/auth/register` | Public | Register (hash password, link pending invites) |
| POST | `/auth/login` | Public | Email/password login, returns JWT + user |
| POST | `/auth/google` | Public | Verify Google ID token, upsert/link user, return JWT |
| GET | `/auth/me` | Bearer | Current authenticated user |
| GET | `/groups` | Bearer | List groups for member (count/role/totalSpend) |
| POST | `/groups` | Bearer | Create group (creator becomes owner member) |
| GET | `/groups/:id` | Bearer (member) | Group details |
| POST | `/groups/:id/members` | Bearer (owner) | Add/invite member by `{ email, name }` |
| DELETE | `/groups/:id/members/:email` | Bearer (owner) | Remove member (owner cannot be removed) |
| DELETE | `/groups/:id` | Bearer (owner) | Delete group and cascade-delete its expenses |
| GET | `/groups/:id/expenses` | Bearer (member) | List expenses (`?category=&search=` supported) |
| POST | `/groups/:id/expenses` | Bearer (member) | Add expense (validates members/split sum) |
| PUT | `/expenses/:expenseId` | Bearer (creator/owner) | Update expense |
| DELETE | `/expenses/:expenseId` | Bearer (creator/owner) | Delete expense |
| GET | `/groups/:id/balances` | Bearer (member) | Totals, net balances, category breakdown, settlements |

## 4. Installation & Execution Instructions

### Prerequisites

- **Node.js:** `>=20.19.0` or `>=22.12.0` (matches `backend/package.json` engines) and npm
- **Git**
- **MongoDB:** local MongoDB **or** MongoDB Atlas M0 free tier (database `cleartab`)
- **mongosh** (optional, for quick DB checks)
- A Google Cloud OAuth 2.0 Web Client ID (for Google Sign-In)

### 1) Clone the repository

```bash
git clone <your-repo-url>
cd ClearTab
```

### 2) Install backend dependencies

```bash
cd backend
npm install
```

### 3) Install frontend dependencies

```bash
cd ../frontend
npm install
```

### 4) Configure environment variables

Create env files from the examples:

```bash
# from repo root (Git Bash)
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

PowerShell equivalent:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

`backend/.env` (see `backend/.env.example`):

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/cleartab
JWT_SECRET=<long-random-secret>
GOOGLE_CLIENT_ID=<your-google-web-client-id>.apps.googleusercontent.com
# Comma-separated allowed frontend origins (local + deployed GitHub Pages URL)
CLIENT_URL=http://localhost:5173
```

`frontend/.env` (see `frontend/.env.example`):

```env
VITE_API_URL=http://localhost:5000/api
VITE_GOOGLE_CLIENT_ID=<same-google-web-client-id>.apps.googleusercontent.com
```

Notes:
- Use the **same** Google Web Client ID for `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`.
- For Atlas, set `MONGODB_URI` to your Atlas connection string (include db name `cleartab`).
- `CLIENT_URL` accepts comma-separated origins; the backend allows `http://localhost:5173` by default.

### 5) Google OAuth 2.0 (Web Client ID) setup

1. In Google Cloud Console, create/configure an **OAuth 2.0 Client ID** (Web application).
2. Add **Authorized JavaScript origins**:
   - `http://localhost:5173`
   - `https://<username>.github.io` (your GitHub Pages origin)
3. Use the generated client ID in both env files.
4. For basic profile/email scopes, publish the OAuth consent screen to Production when deploying.

### 6) Run locally

Start backend (terminal 1):

```bash
cd backend
npm run dev
# API:    http://localhost:5000/api
# Health: http://localhost:5000/api/health
```

Start frontend (terminal 2):

```bash
cd frontend
npm run dev
# App: http://localhost:5173
```

Optional checks:

```bash
# settlement math verification (no server/DB needed)
cd backend
npm run test:settlement

# quick MongoDB check
mongosh
use cleartab
show collections
```

## 5. Screenshots & Demonstration

| Login | Dashboard | Expenses / Group Detail |
|---|---|---|
| ![Login screen](./frontend/public/1.login.png) | ![Dashboard view](./frontend/public/2.dashborad.png) | ![Expenses and group detail view](./frontend/public/3.expenses.png) |

### Login screen
![ClearTab login screen showing Google and email/password sign-in](./frontend/public/1.login.png)

### Dashboard
![ClearTab dashboard showing shared groups and totals](./frontend/public/2.dashborad.png)

### Expenses and balances
![ClearTab expenses view showing expense logging and balances](./frontend/public/3.expenses.png)



## 6. Testing & Known Limitations

### Testing checklist (core workflows)

- [x] Auth: email/password register/login and Google sign-in flow (JWT issued, `/auth/me` session bootstrap).
- [x] Owner-only actions: invite/add/remove member and delete group enforced; non-owner blocked.
- [x] Invite auto-link: invited Gmail/email is linked when the user registers/signs in with the same email.
- [x] Equal split rounding: `100 / 3 -> 33.34, 33.33, 33.33` (integer-cents; verified by `npm run test:settlement`).
- [x] Custom split validation: rejects invalid totals, duplicates, non-members, and non-positive amounts.
- [x] Balance integrity: add/edit/delete expense updates net balances and simplified settlements.
- [x] Settle Up: records a settlement expense and zeroes balances for settled pairs.
- [x] Cascade delete: owner deleting a group removes its expenses.
- [x] Settlement script passes: `cd backend && npm run test:settlement`.

### Known limitations

- No SMTP invite emails; invites are stored as group member records and auto-linked on sign-in.
- Render free tier sleeps when idle (first request can take ~30-60s); frontend shows a cold-start banner.
- Single currency display (INR), no receipt attachments, and no real-time socket updates.

## 7. Code0 VS Code Extension Usage Experience

Overall, **Code0** was useful as a workflow companion while building ClearTab. The **visual Git tree graph** made branches, commits, and project history much easier to understand than raw terminal output alone, especially when switching context between `backend/` and `frontend/`. The task-oriented flow also made it easy to break the assessment into manageable steps (backend, frontend, integration, deployment/docs) and keep progress visible. I treated Code0's assistance as guidance and verified important behavior in the actual code and with local checks before finalizing.

### Activity 1: Visualizing repository history and commit progress
- **Activity:** Tracked repository progress and commit history across `backend/` and `frontend/` changes while building the MERN app.
- **How Code0 Helped:** The visual Git tree/commit graph gave a clear view of how work evolved over time, making it easier to confirm recent commits and understand the project timeline without relying only on terminal history.
- **What I Independently Verified:** I reviewed the actual workspace state and key files (`backend/`, `frontend/`, `README.md`) and confirmed the final implementation matched the expected project structure.
- **Final Outcome:** I had a clearer picture of commit progress and could package the final submission with confidence.

### Activity 2: Breaking the assessment into manageable tasks
- **Activity:** Split the work into backend setup, frontend UI, integration, and final README/deployment preparation.
- **How Code0 Helped:** Code0 made it easy to create and manage tasks step by step, which kept the scope organized and reduced context switching during implementation.
- **What I Independently Verified:** I manually confirmed each task against the codebase: API routes/controllers, frontend pages/context, env examples, and deployment-related config (`vite.config.js` base, CORS/health endpoint).
- **Final Outcome:** The project moved from setup to a submission-ready state in an ordered, trackable way.

### Activity 3: Organizing backend implementation review
- **Activity:** Reviewed backend structure and core logic for auth, groups, expenses, and settlement calculations.
- **How Code0 Helped:** Code0 helped me navigate and reason through the backend quickly, especially around Express route wiring, validation, and where settlement logic lived.
- **What I Independently Verified:** I inspected `backend/server.js`, route/controller files, models, and `backend/services/settlementService.js` to confirm integer-cents math, custom-split validation, net balance calculation, and greedy debt simplification. I also confirmed the `npm run test:settlement` script exists and covers the `100/3` rounding case.
- **Final Outcome:** Backend behavior was validated against the real implementation, not just assumed from generated suggestions.

### Activity 4: Tracking frontend UI fixes and polish
- **Activity:** Checked frontend flow for auth, group/expense screens, and small project-quality fixes.
- **How Code0 Helped:** Code0 made it easier to track UI polish tasks alongside feature work, including spotting issues to review in the frontend workflow and keeping fixes organized.
- **What I Independently Verified:** I reviewed `frontend/src` (auth context, API client, routes/pages), confirmed `HashRouter`/Google provider setup, and checked `frontend/package.json` for encoding/BOM issues (no BOM detected). I also confirmed screenshot assets exist in `frontend/public/`.
- **Final Outcome:** The frontend structure and key UX elements (dark theme, toasts, protected routes, API wiring) were confirmed against source files.

### Activity 5: Preparing the final submission checklist
- **Activity:** Finalized submission readiness: README accuracy, screenshots, env safety, and deployment notes.
- **How Code0 Helped:** Code0 helped keep the final checklist organized so documentation, asset verification, and repo hygiene were handled as explicit tasks instead of last-minute guesses.
- **What I Independently Verified:** I confirmed `frontend/public/` screenshots (`1.login.png`, `2.dashborad.png`, `3.expenses.png`) are embedded, `.env` files are ignored by `.gitignore` (and `.env.example` files are present), and README commands/paths match the real `backend/` and `frontend/` scripts.
- **Final Outcome:** The repository includes a reviewer-friendly README with real paths, commands, API/schema details, screenshots, and an honest Code0 usage reflection.




