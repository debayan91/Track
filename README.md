# Track

**Track** is a minimalist, single-purpose daily binary tracker designed for zero-friction habit consistency. It features real-time cloud sync across desktop (MacBook) and mobile (Android) and is installable as a standalone Progressive Web App (PWA) via Brave or any Chromium browser.

---

## Features

- **Minimalist, Monochromatic Design:** Clean white canvas, black typography, and dull gray for missed past days. Bright red (`#E60000`) is used strictly for completed states and the brand logo.
- **Time-Slotted Daily Checkpoints:** Create, edit, pause, and reorder daily checkpoints with optional time slots (`HH:mm - HH:mm`) and deadlines, synced in real time via Firestore.
- **Today & Past Day Checkpoints:** Tap-to-complete checkpoints sorted by time slot. Past days remain editable (missed items shown in dull gray), while future days stay strictly locked.
- **Scheduled Push Notifications (FCM):** Optional global and per-checkpoint deadline alerts powered by `firebase-messaging-sw.js` and a 5-minute scheduled Firebase Cloud Function (`checkOverdueCheckpoints`) evaluated in your stored IANA timezone.
- **7-Column Calendar Grid (Mon–Sun):**
  - **Checked (Completed):** Solid bright red square (`#E60000`) with centered white checkmark (`✓`).
  - **Past Unchecked (Missed):** Dull dark gray (`#3A3A3A`) with muted text (shows partial checkpoint count when applicable).
  - **Today (Unchecked):** Crisp white cell with a distinct black border.
  - **Future Cells:** Disabled/unclickable until that calendar day arrives.
  - **Pre-Start Dates:** Disabled and visually recessed.
- **Start Date Control:** Configure and update your start date anytime with atomic sync.
- **Timezone & Midnight Safety:** Local `YYYY-MM-DD` date formatting prevents UTC date off-by-one errors. Listens to visibility changes and timers to automatically roll over at midnight without manual page reloads.
- **4 Real-Time Stat Cards:**
  1. **Total Days:** Total count of checked days since start date.
  2. **Last 7 Days:** Count and percentage in rolling 7-day window.
  3. **Last 30 Days:** Count and percentage in rolling 30-day window.
  4. **Current Streak:** Consecutive checked days up to today (or yesterday if today is not yet checked, preventing midday false resets).
- **Firebase v11+ Sync & Offline Persistence:** Google Sign-In with real-time `onSnapshot` updates and IndexedDB local cache for offline-first support.
- **PWA Ready:** Manifest and service workers configured with solid-red 192x192 and 512x512 app icons, installable directly from Brave's address bar.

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
VITE_FIREBASE_VAPID_KEY=your_web_push_vapid_key_here
```

To generate `VITE_FIREBASE_VAPID_KEY`, open **Project Settings -> Cloud Messaging -> Web Push certificates** in Firebase Console and click **Generate key pair**.

### 3. Deploy Firestore Security Rules & Scheduled Cloud Functions

Deploy rules and functions with the Firebase CLI (note: scheduled Cloud Functions require the Firebase Blaze plan):

```bash
npm install --prefix functions
npx firebase deploy --only firestore:rules,functions
```

> **Brave Push Note:** On desktop Brave, enable **Use Google services for push messaging** under `brave://settings/privacy` so Web Push / FCM tokens can receive background notifications when the PWA is closed.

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
