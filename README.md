# ApexGrid — Full-Stack Formula 1 Analytics Hub (2021–2026+)

A full-stack Formula 1 analytics and telemetry dashboard built with **FastAPI**, **SQLAlchemy (SQLite / PostgreSQL)**, **React (Vite)**, **Tailwind CSS**, and **Recharts**.

## Features
- **Season Overview (2021–Present):** Auto-detects new F1 seasons, displays Driver & Constructor standings, team-colored charts, and driver headshots.
- **Race Center:** Full season calendar, race classification, qualifying Q1/Q2/Q3 splits, and pit stop telemetry.
- **Head-to-Head Comparator:** Compare any two drivers side-by-side with race-by-race finishing position charts.
- **Tire Strategy Telemetry:** OpenF1 tire compound stint timelines (2023–present).
- **Interactive Circuits & DRS Guide:** Track schematics with glowing DRS / Active Aero zones and clickable numbered corners.
- **Paddock News:** Live F1 RSS feed parsed directly by the FastAPI backend (zero CORS or third-party quota limits).

## Quick Start (Local)

### 1. Run the FastAPI Backend
```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate
# macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
API Swagger Docs: `http://localhost:8000/docs`

### 2. Run the React Frontend
```bash
cd frontend
npm install
npm run dev
```
Open: `http://localhost:5173`

## Free Cloud Deployment
1. Push this folder to a **GitHub** repository.
2. **Database (Free):** Create a PostgreSQL database on [Neon](https://neon.tech) and copy `DATABASE_URL`.
3. **Backend (Free):** Deploy `/backend` on [Render](https://render.com) (using `render.yaml`) and paste `DATABASE_URL`.
4. **Frontend (Free):** Import `/frontend` on [Vercel](https://vercel.com) and set `VITE_API_URL` to your Render backend URL.
