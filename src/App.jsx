import React, { useState, useEffect, useRef, useCallback } from 'react';
import Header from './components/Header';
import CalendarGrid from './components/CalendarGrid';
import StatsPanel from './components/StatsPanel';
import LoginScreen from './components/LoginScreen';
import { 
  getTodayString, 
  parseLocalDate, 
  calculateStats,
  formatLocalDate
} from './utils/dateUtils';
import { 
  auth, 
  db, 
  googleProvider, 
  isFirebaseConfigured 
} from './firebase';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut 
} from 'firebase/auth';
import { 
  doc, 
  onSnapshot, 
  setDoc, 
  updateDoc, 
  deleteField 
} from 'firebase/firestore';

const LOCAL_STORAGE_KEY_DATES = 'track_checked_dates';
const LOCAL_STORAGE_KEY_START = 'track_start_date';
const LOCAL_STORAGE_KEY_OFFLINE_MODE = 'track_local_mode';

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [localMode, setLocalMode] = useState(() => {
    return localStorage.getItem(LOCAL_STORAGE_KEY_OFFLINE_MODE) === 'true';
  });

  const [today, setToday] = useState(getTodayString());
  const [startDate, setStartDate] = useState(() => {
    return localStorage.getItem(LOCAL_STORAGE_KEY_START) || getTodayString();
  });
  const [checkedDates, setCheckedDates] = useState(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_DATES);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Calendar View month & year (defaults to today's month/year)
  const initialDate = parseLocalDate(today);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [syncStatus, setSyncStatus] = useState('synced'); // 'synced' | 'syncing' | 'offline'

  // Ref to hold current state to prevent stale closures in async listeners
  const checkedDatesRef = useRef(checkedDates);
  checkedDatesRef.current = checkedDates;

  // 1. Midnight rollover & visibility safety
  useEffect(() => {
    const checkMidnight = () => {
      const currentToday = getTodayString();
      if (currentToday !== today) {
        setToday(currentToday);
      }
    };

    // Check on tab focus / visibility change
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkMidnight();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Set a recurring check every 10 seconds to catch exact midnight rollover
    const interval = setInterval(checkMidnight, 10000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(interval);
    };
  }, [today]);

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
      }
    });

    return () => unsubscribe();
  }, []);

  // 3. Firestore Real-Time Sync via onSnapshot with offline persistence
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
        } else {
          // First time user: initialize doc with today's start date
          const initialStart = startDate || getTodayString();
          setDoc(userDocRef, {
            startDate: initialStart,
            checkedDates: {}
          }, { merge: true }).catch(console.error);
        }

        const isFromCache = snapshot.metadata.fromCache;
        setSyncStatus(isFromCache ? 'offline' : 'synced');
      },
      (error) => {
        console.error('Firestore snapshot listener error:', error);
        setSyncStatus('offline');
      }
    );

    return () => unsubscribe();
  }, [user]);

  // 4. Toggle Date completion
  const handleToggleDate = useCallback(async (dateString) => {
    const isCurrentlyChecked = Boolean(checkedDates[dateString]);
    const nextState = !isCurrentlyChecked;

    // Optimistic UI update
    const updatedDates = { ...checkedDates };
    if (nextState) {
      updatedDates[dateString] = true;
    } else {
      delete updatedDates[dateString];
    }
    setCheckedDates(updatedDates);
    localStorage.setItem(LOCAL_STORAGE_KEY_DATES, JSON.stringify(updatedDates));

    // Sync to Firestore if authenticated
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
        // If doc doesn't exist yet, do setDoc
        try {
          const userDocRef = doc(db, 'users', user.uid);
          await setDoc(userDocRef, {
            startDate: startDate,
            checkedDates: updatedDates
          }, { merge: true });
          setSyncStatus('synced');
        } catch (innerErr) {
          console.error('Fallback setDoc error:', innerErr);
        }
      }
    }
  }, [checkedDates, user, startDate]);

  // 5. Update Start Date
  const handleUpdateStartDate = useCallback(async (newStartDate) => {
    if (!newStartDate) return;
    setStartDate(newStartDate);
    localStorage.setItem(LOCAL_STORAGE_KEY_START, newStartDate);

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
  }, [user]);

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
  };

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

  // Compute 4 statistics
  const stats = calculateStats(checkedDates, startDate, today);

  // Authentication gate
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="w-8 h-8 bg-[#E60000] animate-pulse rounded-xs" />
      </div>
    );
  }

  // If not logged in and not explicitly chose local offline mode, show login screen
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
          user={user}
          onSignOut={handleSignOut}
          syncStatus={user ? syncStatus : (localMode ? 'local' : null)}
        />

        {/* 7-column Calendar Grid */}
        <div className="w-full mt-5">
          <CalendarGrid
            viewYear={viewYear}
            viewMonth={viewMonth}
            startDate={startDate}
            today={today}
            checkedDates={checkedDates}
            onToggleDate={handleToggleDate}
          />
        </div>

        {/* 4 Stats Cards */}
        <StatsPanel stats={stats} />

        {/* Minimal Footer / Status Indicator */}
        <footer className="w-full mt-8 pt-4 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-400 font-mono">
          <div className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${user ? 'bg-green-500' : 'bg-neutral-400'}`} />
            <span>{user ? 'Cloud Synced' : 'Local Storage Mode'}</span>
          </div>
          <span>Track v1.0</span>
        </footer>
      </main>
    </div>
  );
}
