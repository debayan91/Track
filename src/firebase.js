import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, 
  initializeFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager 
} from 'firebase/firestore';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getMessaging,
  getToken,
  deleteToken,
  onMessage,
  isSupported
} from 'firebase/messaging';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || ''
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && 
  firebaseConfig.apiKey !== 'your_api_key_here' &&
  firebaseConfig.projectId
);

export const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY || '';
export const isVapidConfigured = Boolean(
  vapidKey && vapidKey !== 'your_web_push_vapid_key_here'
);

let app = null;
let db = null;
let auth = null;
let googleProvider = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager()
        })
      });
    } catch {
      db = getFirestore(app);
    }
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();
  } catch (err) {
    console.error('Failed to initialize Firebase:', err);
  }
}

export async function getMessagingInstance() {
  if (!isFirebaseConfigured || !app) return null;
  try {
    const supported = await isSupported();
    if (!supported) return null;
    return getMessaging(app);
  } catch {
    return null;
  }
}

export async function registerFcmServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    throw new Error('Service workers are not supported in this browser.');
  }
  const swUrl =
    '/firebase-messaging-sw.js?config=' +
    encodeURIComponent(JSON.stringify(firebaseConfig));
  return navigator.serviceWorker.register(swUrl, {
    scope: '/firebase-cloud-messaging-push-scope'
  });
}

export async function requestAndGetFcmToken() {
  if (!isFirebaseConfigured || !app) {
    throw new Error('Firebase is not configured.');
  }
  if (!isVapidConfigured) {
    throw new Error('Web Push VAPID key is not configured.');
  }
  if (typeof Notification === 'undefined') {
    throw new Error('Browser notifications are not supported.');
  }

  const messaging = await getMessagingInstance();
  if (!messaging) {
    throw new Error('Firebase Cloud Messaging is not supported in this browser.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Notification permission was denied.'
        : 'Notification permission was dismissed.'
    );
  }

  const serviceWorkerRegistration = await registerFcmServiceWorker();
  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration
  });

  if (!token) {
    throw new Error('Unable to obtain FCM registration token.');
  }

  return { token, permission };
}

export async function deleteCurrentFcmToken() {
  try {
    const messaging = await getMessagingInstance();
    if (!messaging) return false;
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration(
        '/firebase-cloud-messaging-push-scope'
      );
      if (!registration) return false;
    }
    return await deleteToken(messaging);
  } catch (err) {
    console.warn('Could not delete client FCM token:', err);
    return false;
  }
}

export async function subscribeForegroundMessages(callback) {
  const messaging = await getMessagingInstance();
  if (!messaging) {
    return () => {};
  }
  return onMessage(messaging, callback);
}

export { app, db, auth, googleProvider };
