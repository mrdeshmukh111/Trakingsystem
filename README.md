# Employee Daily Tool Installation Tracker

A simple, responsive web app for an IT Head to track whether employees from two
teams (**Chennai** and **Mumbai**) have installed a required IT tool.

- **Employees** — no login. Pick a team, find their name, tap **Installation Completed**.
- **Admin (IT Head)** — password-protected dashboard: upload employee lists (CSV/Excel),
  add/edit/delete employees, see completion stats (green = completed, red = pending),
  filter by team/date/status, export reports, and reset tracking for a new campaign.

## Tech Stack

| Layer     | Technology                         |
|-----------|------------------------------------|
| Frontend  | React.js + Vite, Tailwind CSS, Lucide React |
| Backend   | Node.js + Express.js               |
| Database  | SQLite (`better-sqlite3`)          |
| Auth      | Admin password + JWT               |

## Project Structure

```
EmployeeToolTracker/
├── backend/
│   ├── server.js                 # Express app
│   ├── db.js                     # SQLite connection + schema
│   ├── init-db.js                # DB initialization script
│   ├── auth.js                   # Admin JWT auth
│   ├── routes/
│   │   ├── public.js             # Employee endpoints (no login)
│   │   └── admin.js              # Admin endpoints (protected)
│   ├── sample_employees_chennai.csv
│   ├── sample_employees_mumbai.csv
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── pages/EmployeeView.jsx
│   │   ├── pages/AdminLogin.jsx
│   │   ├── pages/AdminDashboard.jsx
│   │   ├── App.jsx  ·  main.jsx  ·  api.js  ·  index.css
│   ├── index.html · vite.config.js · tailwind.config.js · postcss.config.js
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

## Prerequisites

- **Node.js 18+** and npm — https://nodejs.org (verify with `node -v`).

## Run Locally

Open **two terminals** — one for the backend, one for the frontend.

### 1) Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows PowerShell:  copy .env.example .env
#  -> open .env and set ADMIN_PASSWORD and JWT_SECRET
npm run init-db             # creates the SQLite database + seeds the two teams
npm start                   # API at http://localhost:4000
```

### 2) Frontend

```bash
cd frontend
npm install
cp .env.example .env        # Windows PowerShell:  copy .env.example .env
npm run dev                 # app at http://localhost:5173
```

Open **http://localhost:5173**.
- Employee view: `/`
- Admin: `/admin` (password = whatever you set in `backend/.env`).

### Load the sample employees

In the Admin dashboard → **Upload list** → choose **Chennai** →
`backend/sample_employees_chennai.csv`. Repeat for **Mumbai**.

## Admin Features

- Dashboard counts per team: total / completed / pending, plus overall % (green/red).
- Employee-wise status with team, date, and status filters.
- Upload employee lists via CSV/Excel (duplicates skipped automatically).
- Add, edit, delete employees.
- Export the current (filtered) report to **Excel** or **CSV**.
- **New campaign** — reset tracking for a fresh installation drive without deleting
  employee records (old records remain as history).

## How Duplicate Submissions Are Prevented

Each completion is stored as a unique `(employee, campaign)` record in SQLite, so an
employee can only mark themselves completed once per campaign. A second attempt returns
a friendly "already submitted" message.

## Deploy Online

**Backend (Render / Railway / any Node host):**
1. Push this repo to GitHub.
2. Create a new **Web Service** from the repo, root directory `backend`.
3. Build command `npm install`, start command `node init-db.js && node server.js`.
4. Set environment variables: `ADMIN_PASSWORD`, `JWT_SECRET`, `CORS_ORIGIN`
   (your frontend URL), `PORT` (host usually provides it).
   > Note: on hosts with an ephemeral filesystem the SQLite file resets on redeploy.
   > Attach a persistent disk/volume mounted at `backend/data` to keep data.

**Frontend (Vercel / Netlify):**
1. New project from the repo, root directory `frontend`.
2. Build command `npm run build`, output directory `dist`.
3. Set `VITE_API_URL` to your deployed backend URL + `/api`
   (e.g. `https://your-api.onrender.com/api`).

## Security Notes

- Change `ADMIN_PASSWORD` and `JWT_SECRET` before any real use.
- `.env` and the SQLite database are git-ignored and never committed.
- Employees can only submit their own completion; they cannot view or edit the admin
  data or the employee lists.

## License

MIT — free to use and modify.
