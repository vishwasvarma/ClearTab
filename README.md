# ClearTab — Shared Roommate & Trip Expense Splitter (Mini-Splitwise)

A production-clean, beginner-friendly MERN assessment project for splitting shared expenses across roommates and trips. Supports Google Sign-In + email/password auth, owner-managed Gmail/email invites with auto-linking, equal/custom splits, net balances, greedy debt simplification, and one-click Settle Up.

## 1. Project Overview & Live Links

**Problem.** Shared expenses get messy: who paid, who owes, and how to settle without awkward math.

**Solution.** ClearTab lets users create a shared plan, invite members by Gmail/email, log expenses (equal or custom split), see live net balances, and record settlements. Invited members are auto-linked when they sign in with the same email (no SMTP server required).

- **Live Frontend (GitHub Pages):** `[To be added after deployment]`
- **Backend Health URL (Render):** `[To be added after deployment]/api/health`
- **Demo Video / Screenshots:** see section 6

## 2. Core Features
- **Auth:** Google Sign-In (`@react-oauth/google` + backend `google-auth-library` ID token verification) and Email/Password (`bcryptjs`) with JWT (`Authorization: Bearer <token>`).
- **Owner-managed groups:** creator is `owner`; only owner can invite/remove members or delete group.
- **Gmail/email invites with auto-linking:** owner adds member by email; when that email registers/logs in (Google or local), pending group membership is linked automatically.
- **Expenses:** equal or custom splits, category + date + search/filter, edit/delete by creator or owner.
- **Settlement engine:** integer-cents math (no float drift), net balances per member, greedy two-pointer debt simplification, one-click Settle Up (records a Settlement expense).
- **Interactive dark UI:** zinc/slate dark theme, modals/toasts (no browser alert/confirm), skeleton loaders, live remaining-amount bar for custom splits, clickable balance filters, Render cold-start banner.

## 3. Tech Stack & Architecture

| Layer | Tech |
|---|---|
| Frontend | React (Vite), Tailwind CSS, lucide-react, react-router-dom (`HashRouter`), axios, `@react-oauth/google` |
| Backend | Node.js, Express.js, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `google-auth-library`, `cors`, `dotenv` |
| Database | MongoDB (local or MongoDB Atlas M0, db `cleartab`) |
| Deploy | GitHub Pages (frontend), Render Web Service (backend), MongoDB Atlas, Google Cloud OAuth 2.0 |

### Folder structure
```text
ClearTab/
  .gitignore
  README.md
  DEPLOYMENT.md
  frontend/                     # React + Vite frontend (GitHub Pages)
    .env.example
    index.html
    vite.config.js            # base: './' for GitHub Pages
    tailwind.config.js
    src/
      main.jsx                # GoogleOAuthProvider + HashRouter + contexts
      App.jsx                 # routes
      api.js                  # axios instance (VITE_API_URL) + Bearer interceptor hook
      utils.js
      context/
        AuthContext.jsx       # JWT persistence, /auth/me bootstrap, 401 auto-logout
        ToastContext.jsx
      components/
        ProtectedRoute.jsx
      pages/
        LoginPage.jsx
        HomePage.jsx
        GroupDetailPage.jsx
  backend/                     # Express REST API (Render)
    .env.example
    package.json
    server.js
    config/db.js
    middleware/
      authMiddleware.js
      errorHandler.js
    models/
      User.js
      Group.js
      Expense.js
    controllers/
      authController.js
      groupController.js
      expenseController.js
    routes/
      authRoutes.js
      groupRoutes.js
      expenseRoutes.js
    services/
      settlementService.js    # pure split/balance/simplification math
      linkInvites.js
    scripts/
      verifySettlement.js
    utils/
      ApiError.js
      asyncHandler.js
      generateToken.js
      validators.js
```

### MongoDB schema summary
- **User**: `name`, `email` (unique, lowercase), `passwordHash?`, `googleId?`, `avatar?`, `authProvider` (`google|local|both`), timestamps.
- **Group**: `name`, `description`, `ownerId` (ref User), `members[]` = `{ email(lowercase), name, userId? (ref User, null until linked), role(owner|member) }`, timestamps.
- **Expense**: `groupId` (indexed), `title`, `amount` (>=0.01), `paidByEmail`, `splitType` (`equal|custom`), `splits[]` = `{email, amount}`, `category` (`Food|Travel|Stay|Utilities|Other|Settlement`), `isSettlement` (bool), `createdBy` (ref User), `date`, timestamps.

### `settlementService.js` (pure logic)
- `splitEqual(amount, emails)`: converts to integer cents, divides evenly, distributes leftover cents one-by-one (e.g. `100/3 -> 33.34, 33.33, 33.33`).
- `validateCustomSplit(amount, splits, allowedEmails)`: rejects non-members, duplicates, non-positive amounts, and totals that don’t match within `0.01`.
- `calculateNetBalances(members, expenses)`: credits payer, debits each split share; positive = gets back, negative = owes. Includes Settlement expenses so settled debts zero out.
- `simplifyDebts(balances)`: greedy two-pointer (largest debtor vs largest creditor) producing minimal transfer rows; ignores dust < `0.01`.

### REST API endpoints
Base URL: `/api`

| Method | Path | Auth / Role | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Health check |
| POST | `/auth/register` | Public | Register (hash password, link pending invites) |
| POST | `/auth/login` | Public | Email/password login |
| POST | `/auth/google` | Public | Verify Google ID token, upsert/link user |
| GET | `/auth/me` | Bearer | Current user |
| GET | `/groups` | Bearer | Groups where user is a member (count/role/totalSpend) |
| POST | `/groups` | Bearer | Create group (creator becomes owner) |
| GET | `/groups/:id` | Bearer (member) | Group details |
| POST | `/groups/:id/members` | Bearer (owner) | Add/invite member by `{email,name}` |
| DELETE | `/groups/:id/members/:email` | Bearer (owner) | Remove member (cannot remove owner) |
| DELETE | `/groups/:id` | Bearer (owner) | Delete group + cascade expenses |
| GET | `/groups/:id/expenses` | Bearer (member) | List expenses (`?category=&search=`) |
| POST | `/groups/:id/expenses` | Bearer (member) | Add expense (validates members/split sum) |
| PUT | `/expenses/:expenseId` | Bearer (creator/owner) | Update expense |
| DELETE | `/expenses/:expenseId` | Bearer (creator/owner) | Delete expense |
| GET | `/groups/:id/balances` | Bearer (member) | Totals, net balances, category breakdown, settlements |

## 4. Prerequisites & Installation

### Required tools
- Node.js **v20.19+** (or **v22.12+**) and npm
- Git
- MongoDB (local) **or** MongoDB Atlas M0 (free)
- `mongosh` (optional, for terminal DB inspection)
- VS Code

### Optional testing tool
- Thunder Client (VS Code) or Postman

### Free accounts needed
- MongoDB Atlas
- Google Cloud Console (OAuth 2.0 Client ID)
- Render
- GitHub

### Local setup (exact commands)
```bash
# 1) Clone
git clone https://github.com/vishwasvarma/ClearTab.git
cd ClearTab

# 2) Backend deps
cd backend
npm install
cp .env.example .env   # Windows PowerShell: Copy-Item .env.example .env

# 3) Frontend deps
cd ../client
npm install
cp .env.example .env   # Windows PowerShell: Copy-Item .env.example .env
```

Configure `backend/.env`:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/cleartab
JWT_SECRET=<long-random-secret>
GOOGLE_CLIENT_ID=<your-google-web-client-id>.apps.googleusercontent.com
CLIENT_URL=http://localhost:5173
```
Generate a secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Configure `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api
VITE_GOOGLE_CLIENT_ID=<same-google-web-client-id>.apps.googleusercontent.com
```

Verify MongoDB (local) with `mongosh`:
```bash
mongosh
use cleartab
show collections
```

Run backend (terminal 1):
```bash
cd backend
npm run dev
# http://localhost:5000/api/health
```

Run frontend (terminal 2):
```bash
cd frontend
npm run dev
# http://localhost:5173
```

Settlement math check:
```bash
cd backend
npm run test:settlement
```

## 5. Free Deployment Guide (Exact Order)

> Full step-by-step (with console click-paths and code-change notes): **[DEPLOYMENT.md](./DEPLOYMENT.md)**.

1. **MongoDB Atlas (M0 free, db `cleartab`)** → create cluster, DB user, allow `0.0.0.0/0` (Render dynamic IPs), copy driver URI as `MONGODB_URI`. (Render does not offer free managed MongoDB.)
2. **Google Cloud Console OAuth 2.0** → create Web OAuth Client ID, set `GOOGLE_CLIENT_ID` (same value for backend and frontend `VITE_GOOGLE_CLIENT_ID`). Publish app to **In production** (Audience) for basic profile/email scopes. Add Authorized JavaScript origins: `http://localhost:5173` and `https://<username>.github.io`.
3. **Render Web Service (backend, free tier)** → root directory `backend`, build `npm install`, start `npm start`. Env vars: `PORT` (Render-provided), `MONGODB_URI`, `GOOGLE_CLIENT_ID`, `JWT_SECRET`, `CLIENT_URL=https://<username>.github.io/ClearTab`, `NODE_ENV=production`. Expect ~30–60s cold start on free tier.
4. **GitHub Pages (frontend)** → uses `HashRouter` and `vite.config.js` `base: './'`. Set `VITE_API_URL=https://<render-service>.onrender.com/api` and `VITE_GOOGLE_CLIENT_ID` at build time, then deploy:
   ```bash
   cd frontend
   npm run deploy
   ```
   (or use the GitHub Actions workflow in `DEPLOYMENT.md`).

## 6. Screenshots / Demo

| Screen | Preview |
|---|---|
| Login | _[Add screenshot]_ |
| Dashboard | _[Add screenshot]_ |
| Group Details / Balances | _[Add screenshot]_ |
| Add Expense modal | _[Add screenshot]_ |

## 7. Testing & Known Limitations

**Verified workflows (checklist)**
- [ ] Register/login (email+password) and Google sign-in
- [ ] Owner-only invite/add/remove member; non-owner blocked
- [ ] Invited email auto-links on sign-in/register
- [ ] Equal split rounding (`100/3 -> 33.34, 33.33, 33.33`)
- [ ] Invalid custom split rejected (sum mismatch / duplicate / non-member)
- [ ] Balances + simplified settlements update after add/edit/delete
- [ ] Settle Up records settlement and zeroes balances
- [ ] Owner-only group delete cascades expenses
- [ ] Render cold-start banner appears on slow first request

**Known limitations**
- No SMTP invite emails (invite is by email record + auto-link on sign-in).
- Render free tier sleeps when idle (first request may take ~30–60s).
- Single currency (INR display), no receipts/attachments, no real-time sockets.

## 8. Code0 VS Code Extension Usage Experience

### Entry 1
- **Activity:** [To be documented]
- **How Code0 Helped:** [To be documented]
- **What I Independently Verified:** [To be documented]
- **Final Outcome:** [To be documented]

### Entry 2
- **Activity:** [To be documented]
- **How Code0 Helped:** [To be documented]
- **What I Independently Verified:** [To be documented]
- **Final Outcome:** [To be documented]

### Entry 3
- **Activity:** [To be documented]
- **How Code0 Helped:** [To be documented]
- **What I Independently Verified:** [To be documented]
- **Final Outcome:** [To be documented]

### Entry 4
- **Activity:** [To be documented]
- **How Code0 Helped:** [To be documented]
- **What I Independently Verified:** [To be documented]
- **Final Outcome:** [To be documented]

### Entry 5
- **Activity:** [To be documented]
- **How Code0 Helped:** [To be documented]
- **What I Independently Verified:** [To be documented]
- **Final Outcome:** [To be documented]

