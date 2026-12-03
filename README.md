# BioKinetics Companion

A mobile-first, offline-capable Progressive Web App (PWA) for tracking your biokineticist-prescribed **Gym** and **Home** exercises, viewing form diagrams/photos/videos, and logging workouts (sets, reps, weights, pain level, and notes).

## Features
- **Exercise Library**: Filter by **All**, **Gym**, or **Home**, search by name/muscle/cue, and filter by focus area.
- **Visual Form Guides**: Includes 12+ built-in movement SVG diagrams, plus support for **taking/uploading photos**, **uploading video clips**, or **linking YouTube/MP4 videos** directly from your phone.
- **Workout Logger**: Start a Gym, Home, or Custom session; log sets, reps/seconds, weights (`kg`, `lbs`, `BW`, `Band`, `sec`), per-exercise notes, and discomfort/pain rating (`0–10`). Includes a built-in rest timer and auto-saved active session drafts.
- **Workout History**: View past sessions, weekly stats, and **Repeat Workout** in one tap.
- **Private & Offline**: Data and media are saved locally on your phone in IndexedDB, with one-tap JSON Backup Export/Import in **Settings**.

## Preview on Windows (No Extra Tools Needed)
Run:
```powershell
powershell -ExecutionPolicy Bypass -File .\start-server.ps1
```
Then open `http://localhost:8080` in your browser (use DevTools mobile view to test the phone layout).

## Put It on Your Phone (Installable App)
Because mobile browsers require **HTTPS** to install a PWA to your Home Screen:
1. Drag and drop this `biokinetics-app` folder onto a free static host such as **Netlify Drop** (`https://app.netlify.com/drop`), **Cloudflare Pages**, or **GitHub Pages**.
2. Open the generated `https://...` URL on your phone:
   - **iPhone (Safari)**: Tap **Share** → **Add to Home Screen**.
   - **Android (Chrome)**: Tap **⋮ Menu** → **Install app** (or **Add to Home screen**).
