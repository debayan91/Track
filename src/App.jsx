import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Bell, X, Check } from 'lucide-react';
import Header from './components/Header';
import CalendarGrid from './components/CalendarGrid';
import StatsPanel from './components/StatsPanel';
import LoginScreen from './components/LoginScreen';
import TodayCheckpoints from './components/TodayCheckpoints';
import CheckpointsManagerModal from './components/CheckpointsManagerModal';
import SettingsModal from './components/SettingsModal';
import {
  getTodayString,
  parseLocalDate,
  calculateStats,
  getCalendarMonthMatrix
} from './utils/dateUtils';
import {
  getCurrentTimeHHmm,
  getBrowserTimezone,
  computeDayCompletion,
  sortCheckpoints
} from './utils/checkpointUtils';
import {
  auth,
  db,
  googleProvider,
  isFirebaseConfigured,
  isVapidConfigured,
  requestAndGetFcmToken,
  deleteCurrentFcmToken,
  subscribeForegroundMessages
} from './firebase';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  doc,
  collection,
  query,
  where,
  documentId,
  onSnapshot,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  deleteField,
  writeBatch,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore';

const LOCAL_STORAGE_KEY_DATES = 'track_checked_dates';
const LOCAL_STORAGE_KEY_START = 'track_start_date';
const LOCAL_STORAGE_KEY_OFFLINE_MODE = 'track_local_mode';
const LOCAL_STORAGE_KEY_CHECKPOINTS = 'track_checkpoints';
const LOCAL_STORAGE_KEY_LOGS = 'track_checkpoint_logs';
const LOCAL_STORAGE_KEY_FCM_TOKEN = 'track_fcm_token';
const LOCAL_STORAGE_KEY_TIMEZONE = 'track_timezone';

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function getPermissionState() {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [localMode, setLocalMode] = useState(() => {
    return localStorage.getItem(LOCAL_STORAGE_KEY_OFFLINE_MODE) === 'true';
  });

  const [today, setToday] = useState(getTodayString());
  const [selectedDate, setSelectedDate] = useState(() => getTodayString());
  const [currentTimeHHmm, setCurrentTimeHHmm] = useState(() => getCurrentTimeHHmm());

  const [startDate, setStartDate] = useState(() => {
    return localStorage.getItem(LOCAL_STORAGE_KEY_START) || getTodayString();
  });
  const [checkedDates, setCheckedDates] = useState(() =>
    readJsonStorage(LOCAL_STORAGE_KEY_DATES, {})
  );
  const [checkpoints, setCheckpoints] = useState(() =>
    readJsonStorage(LOCAL_STORAGE_KEY_CHECKPOINTS, [])
  );
  const [logsByDate, setLogsByDate] = useState(() =>
    readJsonStorage(LOCAL_STORAGE_KEY_LOGS, {})
  );

  // Notification & timezone settings
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [fcmTokens, setFcmTokens] = useState([]);
  const [timezone, setTimezone] = useState(() => {
    return localStorage.getItem(LOCAL_STORAGE_KEY_TIMEZONE) || getBrowserTimezone();
  });
  const [permissionStatus, setPermissionStatus] = useState(() => getPermissionState());
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [notificationError, setNotificationError] = useState('');
  const [foregroundAlert, setForegroundAlert] = useState(null);

  // Modals
  const [isCheckpointsModalOpen, setIsCheckpointsModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  // Calendar View month & year
  const initialDate = parseLocalDate(today);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [syncStatus, setSyncStatus] = useState('synced');

  const todayRef = useRef(today);
  todayRef.current = today;

  const checkedDatesRef = useRef(checkedDates);
  checkedDatesRef.current = checkedDates;

  const checkpointsRef = useRef(checkpoints);
  checkpointsRef.current = checkpoints;

  const logsByDateRef = useRef(logsByDate);
  logsByDateRef.current = logsByDate;

  const tokenSyncedSessionRef = useRef(null);
  const pendingMarkDoneRef = useRef(null);

  // Capture URL query params (?view=today&markDone=...&date=...) on initial load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const markDoneId = params.get('markDone');
    const markDoneDate = params.get('date') || getTodayString();

    if (viewParam === 'today' || markDoneId) {
      const currentToday = getTodayString();
      setSelectedDate(currentToday);
      const d = parseLocalDate(currentToday);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }

    if (markDoneId) {
      pendingMarkDoneRef.current = {
        checkpointId: markDoneId,
        date: markDoneDate
      };
    }

    if (viewParam || markDoneId) {
      window.history.replaceState({}, '', '/');
    }
  }, []);

  // 1. Midnight rollover, clock updates & permission status refresh
  useEffect(() => {
    const tickClock = () => {
      const currentToday = getTodayString();
      const prevToday = todayRef.current;
      if (currentToday !== prevToday) {
        setToday(currentToday);
        setSelectedDate((prevSelected) =>
          prevSelected === prevToday ? currentToday : prevSelected
        );
      }
      setCurrentTimeHHmm(getCurrentTimeHHmm());
      setPermissionStatus(getPermissionState());
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        tickClock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    const interval = setInterval(tickClock, 15000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(interval);
    };
  }, []);

  // 2. Firebase Auth Listener
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      if (currentUser) {
        setLocalMode(false);
        localStorage.removeItem(LOCAL_STORAGE_KEY_OFFLINE_MODE);
      } else {
        tokenSyncedSessionRef.current = null;
      }
    });

    return () => unsubscribe();
  }, []);

  // 3. Firestore User Profile & Settings Real-Time Sync
  useEffect(() => {
    if (!user || !db) return;

    const userDocRef = doc(db, 'users', user.uid);
    setSyncStatus('syncing');

    const unsubscribe = onSnapshot(
      userDocRef,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          if (data.startDate) {
            setStartDate(data.startDate);
            localStorage.setItem(LOCAL_STORAGE_KEY_START, data.startDate);
          }
          if (data.checkedDates) {
            setCheckedDates(data.checkedDates);
            localStorage.setItem(LOCAL_STORAGE_KEY_DATES, JSON.stringify(data.checkedDates));
          }
          if (typeof data.notificationsEnabled === 'boolean') {
            setNotificationsEnabled(data.notificationsEnabled);
          }
          if (Array.isArray(data.fcmTokens)) {
            setFcmTokens(data.fcmTokens);
          }
          if (data.timezone) {
            setTimezone(data.timezone);
            localStorage.setItem(LOCAL_STORAGE_KEY_TIMEZONE, data.timezone);
          } else {
            const detectedTz = getBrowserTimezone();
            setDoc(userDocRef, { timezone: detectedTz }, { merge: true }).catch(console.error);
          }

          // Silently sync current browser token if notifications are already enabled and granted
          if (
            data.notificationsEnabled === true &&
            getPermissionState() === 'granted' &&
            isVapidConfigured &&
            tokenSyncedSessionRef.current !== user.uid
          ) {
            tokenSyncedSessionRef.current = user.uid;
            requestAndGetFcmToken()
              .then(({ token }) => {
                localStorage.setItem(LOCAL_STORAGE_KEY_FCM_TOKEN, token);
                const existingTokens = Array.isArray(data.fcmTokens) ? data.fcmTokens : [];
                if (!existingTokens.includes(token)) {
                  return updateDoc(userDocRef, {
                    fcmTokens: arrayUnion(token),
                    timezone: data.timezone || getBrowserTimezone()
                  });
                }
                return null;
              })
              .catch((err) => {
                console.warn('Background FCM token sync skipped:', err);
              });
          }
        } else {
          const initialStart = startDate || getTodayString();
          const detectedTz = getBrowserTimezone();
          setDoc(
            userDocRef,
            {
              startDate: initialStart,
              checkedDates: {},
              notificationsEnabled: false,
              fcmTokens: [],
              timezone: detectedTz
            },
            { merge: true }
          ).catch(console.error);
        }

        const isFromCache = snapshot.metadata.fromCache;
        setSyncStatus(isFromCache ? 'offline' : 'synced');
      },
      (error) => {
        console.error('Firestore user snapshot listener error:', error);
        setSyncStatus('offline');
      }
    );

    return () => unsubscribe();
  }, [user]);

  // 4. Firestore Checkpoints Subcollection Real-Time Sync
  useEffect(() => {
    if (!user || !db) return;

    const checkpointsRefCol = collection(db, 'users', user.uid, 'checkpoints');
    const unsubscribe = onSnapshot(
      checkpointsRefCol,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data()
        }));
        const sorted = sortCheckpoints(list);
        setCheckpoints(sorted);
        localStorage.setItem(LOCAL_STORAGE_KEY_CHECKPOINTS, JSON.stringify(sorted));
      },
      (error) => {
        console.error('Firestore checkpoints listener error:', error);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // 5. Firestore Daily Logs Real-Time Sync (visible month range + selectedDate)
  const visibleMonthRange = useMemo(() => {
    const matrix = getCalendarMonthMatrix(viewYear, viewMonth, startDate, today);
    if (!matrix.length) return { start: today, end: today };
    return {
      start: matrix[0].dateString,
      end: matrix[matrix.length - 1].dateString
    };
  }, [viewYear, viewMonth, startDate, today]);

  useEffect(() => {
    if (!user || !db) return;

    const logsCol = collection(db, 'users', user.uid, 'logs');
    const q = query(
      logsCol,
      where(documentId(), '>=', visibleMonthRange.start),
      where(documentId(), '<=', visibleMonthRange.end)
    );

    const unsubscribeRange = onSnapshot(
      q,
      (snapshot) => {
        setLogsByDate((prev) => {
          const next = { ...prev };
          snapshot.docs.forEach((d) => {
            next[d.id] = d.data();
          });
          localStorage.setItem(LOCAL_STORAGE_KEY_LOGS, JSON.stringify(next));
          return next;
        });
      },
      (error) => {
        console.error('Firestore logs range listener error:', error);
      }
    );

    let unsubscribeSelected = () => {};
    if (
      selectedDate &&
      (selectedDate < visibleMonthRange.start || selectedDate > visibleMonthRange.end)
    ) {
      const selectedLogRef = doc(db, 'users', user.uid, 'logs', selectedDate);
      unsubscribeSelected = onSnapshot(
        selectedLogRef,
        (snap) => {
          if (snap.exists()) {
            setLogsByDate((prev) => {
              const next = { ...prev, [selectedDate]: snap.data() };
              localStorage.setItem(LOCAL_STORAGE_KEY_LOGS, JSON.stringify(next));
              return next;
            });
          }
        },
        (error) => {
          console.error('Firestore selected log listener error:', error);
        }
      );
    }

    return () => {
      unsubscribeRange();
      unsubscribeSelected();
    };
  }, [user, visibleMonthRange, selectedDate]);

  // 6. Foreground FCM Message Handler
  useEffect(() => {
    if (!user || !isFirebaseConfigured) return undefined;

    let active = true;
    let unsub = () => {};

    subscribeForegroundMessages((payload) => {
      if (!active) return;
      const data = payload?.data || {};
      const notification = payload?.notification || {};
      const title = data.title || notification.title || 'Checkpoint Overdue';
      const body = data.body || notification.body || '';
      const checkpointId = data.checkpointId || '';
      const date = data.date || todayRef.current;

      setForegroundAlert({
        id: `${Date.now()}`,
        title,
        body,
        checkpointId,
        date
      });
    }).then((fn) => {
      if (active) {
        unsub = fn;
      } else {
        fn();
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [user]);

  // 7. Toggle Date completion (for binary mode when no active checkpoints)
  const handleToggleDate = useCallback(
    async (dateString) => {
      if (dateString > todayRef.current || dateString < startDate) return;
      const currentChecked = checkedDatesRef.current;
      const nextState = !Boolean(currentChecked[dateString]);

      const updatedDates = { ...currentChecked };
      if (nextState) {
        updatedDates[dateString] = true;
      } else {
        delete updatedDates[dateString];
      }
      setCheckedDates(updatedDates);
      localStorage.setItem(LOCAL_STORAGE_KEY_DATES, JSON.stringify(updatedDates));

      if (user && db) {
        try {
          setSyncStatus('syncing');
          const userDocRef = doc(db, 'users', user.uid);
          if (nextState) {
            await updateDoc(userDocRef, {
              [`checkedDates.${dateString}`]: true
            });
          } else {
            await updateDoc(userDocRef, {
              [`checkedDates.${dateString}`]: deleteField()
            });
          }
          setSyncStatus('synced');
        } catch (err) {
          console.error('Error toggling date in Firestore:', err);
          try {
            const userDocRef = doc(db, 'users', user.uid);
            await setDoc(
              userDocRef,
              {
                startDate,
                checkedDates: updatedDates
              },
              { merge: true }
            );
            setSyncStatus('synced');
          } catch (innerErr) {
            console.error('Fallback setDoc error:', innerErr);
          }
        }
      }
    },
    [user, startDate]
  );

  // 8. Toggle Checkpoint completion for selectedDate (or targetDate)
  const handleToggleCheckpoint = useCallback(
    async (checkpointId, targetDate = selectedDate, forceState = null) => {
      const dateStr = targetDate || todayRef.current;
      if (!checkpointId || dateStr > todayRef.current || dateStr < startDate) return;

      const existingLog = logsByDateRef.current[dateStr] || {};
      const prevCompleted = existingLog.completedCheckpoints || {};
      const nextState =
        forceState !== null ? Boolean(forceState) : !Boolean(prevCompleted[checkpointId]);

      const nextCompleted = { ...prevCompleted };
      if (nextState) {
        nextCompleted[checkpointId] = true;
      } else {
        delete nextCompleted[checkpointId];
      }

      const nextLogs = {
        ...logsByDateRef.current,
        [dateStr]: {
          ...existingLog,
          completedCheckpoints: nextCompleted
        }
      };
      setLogsByDate(nextLogs);
      localStorage.setItem(LOCAL_STORAGE_KEY_LOGS, JSON.stringify(nextLogs));

      // Sync day completion status to checkedDates & Stats when active checkpoints exist
      const hasActiveCheckpoints = checkpointsRef.current.some(
        (cp) => cp && cp.active !== false
      );
      const { allCompleted } = computeDayCompletion(checkpointsRef.current, nextCompleted);
      const nextCheckedDates = { ...checkedDatesRef.current };
      const wasDayChecked = Boolean(nextCheckedDates[dateStr]);
      const dayChanged = hasActiveCheckpoints && wasDayChecked !== allCompleted;

      if (allCompleted) {
        nextCheckedDates[dateStr] = true;
      } else {
        delete nextCheckedDates[dateStr];
      }

      if (dayChanged) {
        setCheckedDates(nextCheckedDates);
        localStorage.setItem(LOCAL_STORAGE_KEY_DATES, JSON.stringify(nextCheckedDates));
      }

      if (user && db) {
        try {
          setSyncStatus('syncing');
          const logDocRef = doc(db, 'users', user.uid, 'logs', dateStr);
          if (nextState) {
            await setDoc(
              logDocRef,
              { completedCheckpoints: { [checkpointId]: true } },
              { merge: true }
            );
          } else {
            await updateDoc(logDocRef, {
              [`completedCheckpoints.${checkpointId}`]: deleteField()
            }).catch(async () => {
              await setDoc(
                logDocRef,
                { completedCheckpoints: nextCompleted },
                { merge: true }
              );
            });
          }

          if (dayChanged) {
            const userDocRef = doc(db, 'users', user.uid);
            if (allCompleted) {
              await setDoc(
                userDocRef,
                { checkedDates: { [dateStr]: true } },
                { merge: true }
              );
            } else {
              await updateDoc(userDocRef, {
                [`checkedDates.${dateStr}`]: deleteField()
              }).catch(async () => {
                await setDoc(
                  userDocRef,
                  { checkedDates: nextCheckedDates },
                  { merge: true }
                );
              });
            }
          }
          setSyncStatus('synced');
        } catch (err) {
          console.error('Error updating checkpoint log in Firestore:', err);
          setSyncStatus('offline');
        }
      }
    },
    [selectedDate, startDate, user]
  );

  // Process pending Mark Done from query param or Service Worker message
  useEffect(() => {
    if (authLoading) return;
    if (!user && !localMode && isFirebaseConfigured) return;

    if (pendingMarkDoneRef.current) {
      const { checkpointId, date } = pendingMarkDoneRef.current;
      pendingMarkDoneRef.current = null;
      handleToggleCheckpoint(checkpointId, date || todayRef.current, true);
    }
  }, [authLoading, user, localMode, handleToggleCheckpoint]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined;

    const handleSwMessage = (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'NAVIGATE_TODAY') {
        const currentToday = todayRef.current;
        setSelectedDate(currentToday);
        const d = parseLocalDate(currentToday);
        setViewYear(d.getFullYear());
        setViewMonth(d.getMonth());
      } else if (msg.type === 'MARK_CHECKPOINT_DONE' && msg.checkpointId) {
        const targetDate = msg.date || todayRef.current;
        setSelectedDate(todayRef.current);
        handleToggleCheckpoint(msg.checkpointId, targetDate, true);
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [handleToggleCheckpoint]);

  // 9. Checkpoint CRUD Handlers
  const handleCreateCheckpoint = useCallback(
    async (data) => {
      const payload = {
        title: String(data.title || '').trim().slice(0, 200),
        timeSlotStart: data.timeSlotStart || '',
        deadline: data.deadline || '',
        notify: Boolean(data.notify && data.deadline),
        active: data.active !== false,
        order: typeof data.order === 'number' && data.order >= 0 ? data.order : 0
      };

      if (user && db) {
        setSyncStatus('syncing');
        const colRef = collection(db, 'users', user.uid, 'checkpoints');
        await addDoc(colRef, payload);
        setSyncStatus('synced');
        return;
      }

      const id = `cp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const nextList = sortCheckpoints([...checkpointsRef.current, { id, ...payload }]);
      setCheckpoints(nextList);
      localStorage.setItem(LOCAL_STORAGE_KEY_CHECKPOINTS, JSON.stringify(nextList));
    },
    [user]
  );

  const handleUpdateCheckpoint = useCallback(
    async (checkpointId, patch) => {
      const existing = checkpointsRef.current.find((c) => c.id === checkpointId);
      if (!existing) return;

      const merged = {
        title:
          patch.title !== undefined
            ? String(patch.title).trim().slice(0, 200)
            : existing.title,
        timeSlotStart:
          patch.timeSlotStart !== undefined
            ? patch.timeSlotStart || ''
            : existing.timeSlotStart || '',
        deadline:
          patch.deadline !== undefined
            ? patch.deadline || ''
            : existing.deadline || '',
        notify: patch.notify !== undefined ? Boolean(patch.notify) : Boolean(existing.notify),
        active: patch.active !== undefined ? Boolean(patch.active) : existing.active !== false,
        order:
          typeof patch.order === 'number' && patch.order >= 0
            ? patch.order
            : existing.order ?? 0
      };
      if (!merged.deadline) {
        merged.notify = false;
      }

      if (user && db) {
        setSyncStatus('syncing');
        const docRef = doc(db, 'users', user.uid, 'checkpoints', checkpointId);
        await updateDoc(docRef, merged);
        setSyncStatus('synced');
        return;
      }

      const nextList = sortCheckpoints(
        checkpointsRef.current.map((c) =>
          c.id === checkpointId ? { id: checkpointId, ...merged } : c
        )
      );
      setCheckpoints(nextList);
      localStorage.setItem(LOCAL_STORAGE_KEY_CHECKPOINTS, JSON.stringify(nextList));
    },
    [user]
  );

  const handleDeleteCheckpoint = useCallback(
    async (checkpointId) => {
      if (user && db) {
        setSyncStatus('syncing');
        const docRef = doc(db, 'users', user.uid, 'checkpoints', checkpointId);
        await deleteDoc(docRef);
        setSyncStatus('synced');
        return;
      }

      const nextList = checkpointsRef.current.filter((c) => c.id !== checkpointId);
      setCheckpoints(nextList);
      localStorage.setItem(LOCAL_STORAGE_KEY_CHECKPOINTS, JSON.stringify(nextList));
    },
    [user]
  );

  const handleReorderCheckpoints = useCallback(
    async (reorderedList) => {
      if (user && db) {
        setSyncStatus('syncing');
        const batch = writeBatch(db);
        reorderedList.forEach((cp, idx) => {
          const docRef = doc(db, 'users', user.uid, 'checkpoints', cp.id);
          batch.update(docRef, { order: idx });
        });
        await batch.commit();
        setSyncStatus('synced');
        return;
      }

      const sorted = sortCheckpoints(
        reorderedList.map((cp, idx) => ({ ...cp, order: idx }))
      );
      setCheckpoints(sorted);
      localStorage.setItem(LOCAL_STORAGE_KEY_CHECKPOINTS, JSON.stringify(sorted));
    },
    [user]
  );

  // 10. Global Notifications & Timezone Handlers
  const handleToggleNotifications = useCallback(async () => {
    if (!user || !db) return;
    setNotificationError('');
    setNotificationBusy(true);
    const userDocRef = doc(db, 'users', user.uid);

    try {
      if (!notificationsEnabled) {
        const { token, permission } = await requestAndGetFcmToken();
        setPermissionStatus(permission);
        localStorage.setItem(LOCAL_STORAGE_KEY_FCM_TOKEN, token);

        const tz = timezone || getBrowserTimezone();
        await setDoc(
          userDocRef,
          {
            notificationsEnabled: true,
            fcmTokens: arrayUnion(token),
            timezone: tz
          },
          { merge: true }
        );
      } else {
        const storedToken = localStorage.getItem(LOCAL_STORAGE_KEY_FCM_TOKEN);
        await deleteCurrentFcmToken();
        localStorage.removeItem(LOCAL_STORAGE_KEY_FCM_TOKEN);

        const updates = { notificationsEnabled: false };
        if (storedToken) {
          updates.fcmTokens = arrayRemove(storedToken);
        }
        await updateDoc(userDocRef, updates).catch(async () => {
          await setDoc(userDocRef, { notificationsEnabled: false }, { merge: true });
        });
      }
    } catch (err) {
      setPermissionStatus(getPermissionState());
      setNotificationError(err?.message || 'Failed to update push notification settings.');
    } finally {
      setNotificationBusy(false);
    }
  }, [user, notificationsEnabled, timezone]);

  const handleRefreshToken = useCallback(async () => {
    if (!user || !db) return;
    setNotificationError('');
    setNotificationBusy(true);
    try {
      const { token, permission } = await requestAndGetFcmToken();
      setPermissionStatus(permission);
      localStorage.setItem(LOCAL_STORAGE_KEY_FCM_TOKEN, token);
      const userDocRef = doc(db, 'users', user.uid);
      await setDoc(
        userDocRef,
        {
          notificationsEnabled: true,
          fcmTokens: arrayUnion(token),
          timezone: timezone || getBrowserTimezone()
        },
        { merge: true }
      );
    } catch (err) {
      setPermissionStatus(getPermissionState());
      setNotificationError(err?.message || 'Failed to sync device token.');
    } finally {
      setNotificationBusy(false);
    }
  }, [user, timezone]);

  const handleUpdateTimezone = useCallback(
    async (newTimezone) => {
      const trimmed = String(newTimezone || '').trim();
      if (!trimmed) return;
      try {
        Intl.DateTimeFormat(undefined, { timeZone: trimmed });
      } catch {
        setNotificationError(`Invalid IANA timezone: ${trimmed}`);
        return;
      }

      setNotificationError('');
      setTimezone(trimmed);
      localStorage.setItem(LOCAL_STORAGE_KEY_TIMEZONE, trimmed);

      if (user && db) {
        try {
          const userDocRef = doc(db, 'users', user.uid);
          await setDoc(userDocRef, { timezone: trimmed }, { merge: true });
        } catch (err) {
          console.error('Error updating timezone:', err);
        }
      }
    },
    [user]
  );

  // 11. Update Start Date
  const handleUpdateStartDate = useCallback(
    async (newStartDate) => {
      if (!newStartDate) return;
      setStartDate(newStartDate);
      localStorage.setItem(LOCAL_STORAGE_KEY_START, newStartDate);

      if (selectedDate < newStartDate) {
        setSelectedDate(newStartDate);
      }

      if (user && db) {
        try {
          setSyncStatus('syncing');
          const userDocRef = doc(db, 'users', user.uid);
          await setDoc(userDocRef, { startDate: newStartDate }, { merge: true });
          setSyncStatus('synced');
        } catch (err) {
          console.error('Error updating start date:', err);
        }
      }
    },
    [user, selectedDate]
  );

  // Calendar Navigation
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((prev) => prev - 1);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((prev) => prev + 1);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  };

  const handleJumpToday = () => {
    const todayD = parseLocalDate(today);
    setViewYear(todayD.getFullYear());
    setViewMonth(todayD.getMonth());
    setSelectedDate(today);
  };

  const handleSelectDate = useCallback(
    (dateStr) => {
      if (!dateStr || dateStr > todayRef.current || dateStr < startDate) return;
      setSelectedDate(dateStr);
    },
    [startDate]
  );

  const handleSignIn = async () => {
    if (auth && googleProvider) {
      await signInWithPopup(auth, googleProvider);
    }
  };

  const handleSignOut = async () => {
    if (auth) {
      await signOut(auth);
      setUser(null);
    }
  };

  const handleContinueOffline = () => {
    setLocalMode(true);
    localStorage.setItem(LOCAL_STORAGE_KEY_OFFLINE_MODE, 'true');
  };

  // Compute day progress map for CalendarGrid
  const activeCheckpoints = useMemo(
    () => checkpoints.filter((cp) => cp && cp.active !== false),
    [checkpoints]
  );
  const hasCheckpoints = activeCheckpoints.length > 0;

  const dayProgressMap = useMemo(() => {
    if (!hasCheckpoints) return {};
    const map = {};
    for (const [dateStr, logEntry] of Object.entries(logsByDate)) {
      const { completedCount, totalCount } = computeDayCompletion(
        activeCheckpoints,
        logEntry?.completedCheckpoints
      );
      map[dateStr] = { completed: completedCount, total: totalCount };
    }
    return map;
  }, [hasCheckpoints, activeCheckpoints, logsByDate]);

  const selectedCompletedMap = logsByDate[selectedDate]?.completedCheckpoints || {};

  // Compute 4 statistics
  const stats = calculateStats(checkedDates, startDate, today);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="w-8 h-8 bg-[#E60000] animate-pulse rounded-xs" />
      </div>
    );
  }

  if (!user && !localMode && isFirebaseConfigured) {
    return (
      <LoginScreen
        onSignIn={handleSignIn}
        onContinueOffline={handleContinueOffline}
        isConfigured={isFirebaseConfigured}
      />
    );
  }

  return (
    <div className="min-h-screen bg-white text-black flex flex-col items-center selection:bg-red-100 selection:text-red-900 pb-12 sm:pb-16">
      <main className="w-full max-w-[480px] px-4 pt-4 sm:pt-8 sm:px-6 flex flex-col items-center">
        {/* Foreground Push Notification Toast */}
        {foregroundAlert && (
          <div
            className="w-full mb-4 p-3 border border-black bg-white rounded-sm shadow-sm flex items-start justify-between gap-3"
            role="status"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-6 h-6 bg-[#E60000] text-white rounded-xs flex items-center justify-center shrink-0 mt-0.5">
                <Bell className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold uppercase tracking-wider text-black">
                  {foregroundAlert.title}
                </div>
                {foregroundAlert.body && (
                  <p className="text-xs text-neutral-600 mt-0.5 break-words">
                    {foregroundAlert.body}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {foregroundAlert.checkpointId && (
                <button
                  type="button"
                  onClick={() => {
                    handleToggleCheckpoint(
                      foregroundAlert.checkpointId,
                      foregroundAlert.date || today,
                      true
                    );
                    setForegroundAlert(null);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-[#E60000] text-white text-[10px] font-bold uppercase tracking-wider rounded-xs hover:bg-[#d40000] cursor-pointer"
                >
                  <Check className="w-3 h-3" />
                  <span>Mark Done</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setForegroundAlert(null)}
                className="p-1 text-neutral-400 hover:text-black cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Top Header & Navigation */}
        <Header
          viewYear={viewYear}
          viewMonth={viewMonth}
          startDate={startDate}
          today={today}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onJumpToday={handleJumpToday}
          onUpdateStartDate={handleUpdateStartDate}
          onOpenCheckpoints={() => setIsCheckpointsModalOpen(true)}
          onOpenSettings={() => {
            setNotificationError('');
            setPermissionStatus(getPermissionState());
            setIsSettingsModalOpen(true);
          }}
          notificationsEnabled={notificationsEnabled}
          checkpointsCount={activeCheckpoints.length}
          user={user}
          onSignOut={handleSignOut}
          syncStatus={user ? syncStatus : localMode ? 'local' : null}
        />

        {/* Today / Selected Day Checkpoints */}
        <TodayCheckpoints
          selectedDate={selectedDate}
          today={today}
          startDate={startDate}
          checkpoints={checkpoints}
          completedMap={selectedCompletedMap}
          currentTimeHHmm={currentTimeHHmm}
          onSelectDate={handleSelectDate}
          onToggleCheckpoint={(checkpointId) =>
            handleToggleCheckpoint(checkpointId, selectedDate)
          }
          onOpenManager={() => setIsCheckpointsModalOpen(true)}
        />

        {/* 7-column Calendar Grid */}
        <div className="w-full mt-5">
          <CalendarGrid
            viewYear={viewYear}
            viewMonth={viewMonth}
            startDate={startDate}
            today={today}
            checkedDates={checkedDates}
            selectedDate={selectedDate}
            dayProgressMap={dayProgressMap}
            hasCheckpoints={hasCheckpoints}
            onToggleDate={handleToggleDate}
            onSelectDate={handleSelectDate}
          />
        </div>

        {/* 4 Stats Cards */}
        <StatsPanel stats={stats} />

        {/* Minimal Footer / Status Indicator */}
        <footer className="w-full mt-8 pt-4 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-400 font-mono">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${user ? 'bg-green-500' : 'bg-neutral-400'}`}
            />
            <span>{user ? 'Cloud Synced' : 'Local Storage Mode'}</span>
          </div>
          <span>Track v1.1</span>
        </footer>
      </main>

      {/* Checkpoints CRUD Modal */}
      <CheckpointsManagerModal
        isOpen={isCheckpointsModalOpen}
        onClose={() => setIsCheckpointsModalOpen(false)}
        checkpoints={checkpoints}
        notificationsEnabled={notificationsEnabled}
        onCreateCheckpoint={handleCreateCheckpoint}
        onUpdateCheckpoint={handleUpdateCheckpoint}
        onDeleteCheckpoint={handleDeleteCheckpoint}
        onReorderCheckpoints={handleReorderCheckpoints}
      />

      {/* Settings Modal (Global Notifications & Timezone) */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        user={user}
        notificationsEnabled={notificationsEnabled}
        fcmTokens={fcmTokens}
        timezone={timezone}
        permissionStatus={permissionStatus}
        isVapidConfigured={isVapidConfigured}
        notificationBusy={notificationBusy}
        notificationError={notificationError}
        onToggleNotifications={handleToggleNotifications}
        onRefreshToken={handleRefreshToken}
        onUpdateTimezone={handleUpdateTimezone}
      />
    </div>
  );
}
