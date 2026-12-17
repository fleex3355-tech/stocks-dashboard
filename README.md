# 美股與 AI 投資週期週報 (US Market & AI Investment Cycle Report)

Dark-mode static web dashboard prototype built with **Vite + React + Tailwind CSS** for a weekly Traditional Chinese US Market & AI Investment Cycle report.

## Data Structure (Step 1: Static JSON)
- `public/data/index.json` — List of available weekly reports for the top-bar week switcher.
- `public/data/latest_report.json` — Default latest weekly report loaded on initial visit.
- `public/data/reports/*.json` — Historical weekly snapshots (`2026-12-07.json`, `2026-11-30.json`).

## Local Preview
```bash
cd /Users/flex/Desktop/Stocks
npm install
npm run dev
```

## Deploy to Render Static Site
This repository includes `render.yaml` pre-configured for Render Static Site:
- **Build Command:** `npm install && npm run build`
- **Publish Directory:** `dist`
- **Rewrite Rule:** `/* -> /index.html`
