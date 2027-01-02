# CampusShare

Web & Mobile I (INFT 2302), Project 2, Scenario A — CampusShare: lend, borrow and rent university community resources.

Group 9: Said Mehraliyev, Murad Musali, Elvin Garabayli

## Structure

| Folder | What |
|---|---|
| `backend/` | Supplied course REST API (Node.js + Express, JSON storage), extended with messaging between consumers and providers and with waiting lists. |
| `frontend/` | React app (Vite + React Router). |

## Run locally

Requires Node.js 24 LTS.

Backend (terminal 1):

```bash
cd backend
npm ci
cp .env.example .env        # SCENARIO=campus-share
npm start                   # http://127.0.0.1:3001/api, Swagger: http://127.0.0.1:3001/api-docs/
```

Frontend (terminal 2):

```bash
cd frontend
npm ci
cp .env.example .env        # VITE_API_URL=http://127.0.0.1:3001
npm run dev                 # http://localhost:5173
```

Windows PowerShell: use `Copy-Item .env.example .env` instead of `cp` in both folders.

Reset demo data: stop the backend, then `cd backend && npm run reset`.

## Demonstration users

To be filled in.
