# Track

**Track** is a minimalist, single-purpose daily binary tracker designed for zero-friction habit consistency. It features real-time cloud sync across desktop (MacBook) and mobile (Android) and is installable as a standalone Progressive Web App (PWA) via Brave or any Chromium browser.

---

## Features

- **Minimalist, Monochromatic Design:** Clean white canvas, black typography, and dull gray for missed past days. Bright red (`#E60000`) is used strictly for completed days and the brand logo.
- **Single-Purpose Binary Tracking:** Click or tap any day cell between your Start Date and Today to toggle it between checked (completed) and unchecked.
- **7-Column Calendar Grid (Mon–Sun):**
  - **Checked (Completed):** Solid bright red square (`#E60000`) with centered white checkmark (`✓`).
  - **Past Unchecked (Missed):** Dull dark gray (`#3A3A3A`) with muted text.
  - **Today (Unchecked):** Crisp white cell with a distinct black border.
  - **Future Cells:** Disabled/unclickable until that calendar day arrives.
  - **Pre-Start Dates:** Disabled and visually recessed.
- **Start Date Control:** Configure and update your habit's start date anytime with atomic sync.
- **Timezone & Midnight Safety:** Local `YYYY-MM-DD` date formatting prevents UTC date off-by-one errors. Listens to visibility changes and timers to automatically roll over at midnight without manual page reloads.
- **4 Real-Time Stat Cards:**
  1. **Total Days:** Total count of checked days since start date.
  2. **Last 7 Days:** Count and percentage in rolling 7-day window.
  3. **Last 30 Days:** Count and percentage in rolling 30-day window.
  4. **Current Streak:** Consecutive checked days up to today (or yesterday if today is not yet checked, preventing midday false resets).
- **Firebase v10+ Sync & Offline Persistence:** Google Sign-In with real-time `onSnapshot` updates and IndexedDB local cache for offline-first support.
- **PWA Ready:** Manifest and service worker configured with solid-red 192x192 and 512x512 app icons, installable directly from Brave's address bar.

---

## Getting Started

### 1. Installation

Clone the repository and install dependencies:

```bash
npm install
```

### 2. Configure Firebase

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a new project.
2. In **Authentication** -> **Sign-in method**, enable **Google**.
3. In **Firestore Database**, create a database in production mode.
4. Go to **Project Settings** -> **General** -> **Your apps** -> **Add Web App** (`</>`).
5. Copy your Firebase web configuration values.
6. Create a `.env` file in the project root based on `.env.example`:

```bash
cp .env.example .env
```

Fill in your Firebase credentials in `.env`:

```env
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=your-app.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-app
VITE_FIREBASE_STORAGE_BUCKET=your-app.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=1234567890
VITE_FIREBASE_APP_ID=1:1234567890:web:...
```

### 3. Deploy Firestore Security Rules

Copy the contents of `firestore.rules` into your Firebase Console (**Firestore Database** -> **Rules**) and publish:

```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Installing as a PWA (Brave / Chrome / Android)

1. Open the hosted or local app in **Brave** or **Chrome**.
2. **On MacBook / Desktop:** Click the install icon in the address bar (or menu `...` -> **Install Track**).
3. **On Android:** Tap menu `⋮` -> **Add to Home screen** / **Install App**.
4. Track runs in standalone mode with its solid-red icon and zero browser chrome.

---

## Deployment

### Vercel / Netlify
1. Connect your GitHub repository to Vercel or Netlify.
2. Set Build Command: `npm run build`
3. Set Output Directory: `dist`
4. Add the `VITE_FIREBASE_*` environment variables in your deployment dashboard.

### Firebase Hosting
```bash
npm run build
npx firebase deploy --only hosting
```
