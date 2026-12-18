import React, { useState, useEffect } from 'react';
import { X, Bell, Globe, RefreshCw } from 'lucide-react';
import { getBrowserTimezone } from '../utils/checkpointUtils';

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney'
];

export default function SettingsModal({
  isOpen,
  onClose,
  user,
  notificationsEnabled,
  fcmTokens,
  timezone,
  permissionStatus,
  isVapidConfigured,
  notificationBusy,
  notificationError,
  onToggleNotifications,
  onRefreshToken,
  onUpdateTimezone
}) {
  const [customTimezone, setCustomTimezone] = useState(timezone || '');

  useEffect(() => {
    setCustomTimezone(timezone || '');
  }, [timezone, isOpen]);

  if (!isOpen) return null;

  const deviceCount = fcmTokens?.length || 0;
  const isCustomInList = COMMON_TIMEZONES.includes(timezone);
  const timezoneOptions = isCustomInList || !timezone
    ? COMMON_TIMEZONES
    : [timezone, ...COMMON_TIMEZONES];

  const handleTimezoneSubmit = (e) => {
    e.preventDefault();
    const trimmed = customTimezone.trim();
    if (trimmed) {
      onUpdateTimezone(trimmed);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="w-full max-w-md max-h-[90vh] flex flex-col bg-white border border-black rounded-sm shadow-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 bg-neutral-50">
          <h2 className="text-xs font-black uppercase tracking-wider text-black">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-neutral-500 hover:text-black rounded-xs hover:bg-neutral-200/60 transition-colors cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Section 1: Push Notifications */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 border-b border-neutral-200 pb-1.5">
              <Bell className="w-3.5 h-3.5 text-black" />
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-black">
                Push Notifications
              </h3>
            </div>

            {!user && (
              <p className="text-xs text-neutral-600 bg-neutral-50 border border-neutral-200 px-3 py-2 rounded-xs">
                Sign in with Google to enable scheduled cloud push notifications across MacBook and Android.
              </p>
            )}

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-black">
                  Global Deadline Alerts
                </div>
                <div className="text-[11px] text-neutral-500">
                  Receive push alerts when a checkpoint deadline is reached.
                </div>
              </div>

              <button
                type="button"
                disabled={!user || notificationBusy}
                onClick={onToggleNotifications}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none ${
                  notificationsEnabled ? 'bg-[#E60000]' : 'bg-neutral-200'
                } ${
                  !user || notificationBusy
                    ? 'opacity-50 cursor-not-allowed'
                    : 'cursor-pointer'
                }`}
                role="switch"
                aria-checked={Boolean(notificationsEnabled)}
                aria-label="Toggle push notifications"
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    notificationsEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Status Indicators */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="border border-neutral-200 rounded-xs px-2.5 py-2 bg-neutral-50">
                <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  Browser Permission
                </div>
                <div className="font-mono text-xs font-semibold text-black mt-0.5">
                  {permissionStatus || 'default'}
                </div>
              </div>

              <div className="border border-neutral-200 rounded-xs px-2.5 py-2 bg-neutral-50">
                <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  Registered Devices
                </div>
                <div className="font-mono text-xs font-semibold text-black mt-0.5">
                  {deviceCount}
                </div>
              </div>
            </div>

            {!isVapidConfigured && (
              <p className="text-[11px] text-neutral-600 bg-neutral-50 border border-neutral-200 px-2.5 py-2 rounded-xs">
                VAPID key is not configured. Set <code className="font-mono text-[10px] bg-neutral-200 px-1 rounded-xs">VITE_FIREBASE_VAPID_KEY</code> in your environment to enable web push registration.
              </p>
            )}

            {permissionStatus === 'denied' && (
              <div className="border border-neutral-300 bg-neutral-50 px-3 py-2.5 rounded-xs space-y-1.5 text-[11px] text-neutral-700">
                <div className="font-bold uppercase tracking-wider text-[10px] text-black">
                  Notifications Blocked by Browser
                </div>
                <p>
                  <strong>Brave Desktop:</strong> Open Site Settings -&gt; Notifications -&gt; Allow, and ensure Brave Settings -&gt; Privacy and security -&gt; &ldquo;Use Google services for push messaging&rdquo; is enabled.
                </p>
                <p>
                  <strong>Brave Android:</strong> Tap the lock/tune icon in the address bar -&gt; Permissions -&gt; Notifications -&gt; Allow, and verify Brave notifications are enabled in Android System Settings.
                </p>
              </div>
            )}

            {notificationError && (
              <div className="border border-[#E60000] bg-red-50 text-[#E60000] px-3 py-2 rounded-xs text-xs font-medium">
                {notificationError}
              </div>
            )}

            {user && notificationsEnabled && (
              <button
                type="button"
                disabled={notificationBusy}
                onClick={onRefreshToken}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-black bg-white text-black text-[11px] font-bold uppercase tracking-wider rounded-xs hover:bg-neutral-50 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${notificationBusy ? 'animate-spin' : ''}`} />
                <span>Sync This Device</span>
              </button>
            )}
          </section>

          {/* Section 2: Timezone */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 border-b border-neutral-200 pb-1.5">
              <Globe className="w-3.5 h-3.5 text-black" />
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-black">
                Timezone
              </h3>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-neutral-500">Current: </span>
                <span className="font-mono font-semibold text-black">
                  {timezone || 'UTC'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  const detected = getBrowserTimezone();
                  setCustomTimezone(detected);
                  onUpdateTimezone(detected);
                }}
                className="px-2.5 py-1 border border-neutral-300 bg-white text-black text-[10px] font-bold uppercase tracking-wider rounded-xs hover:border-black transition-colors cursor-pointer"
              >
                Use Browser Timezone
              </button>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="tz-select"
                className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600"
              >
                Select Common Timezone
              </label>
              <select
                id="tz-select"
                value={timezone || 'UTC'}
                onChange={(e) => {
                  setCustomTimezone(e.target.value);
                  onUpdateTimezone(e.target.value);
                }}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-neutral-300 rounded-xs text-black focus:outline-none focus:border-black"
              >
                {timezoneOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleTimezoneSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={customTimezone}
                onChange={(e) => setCustomTimezone(e.target.value)}
                placeholder="e.g. Asia/Kolkata"
                aria-label="Custom IANA timezone"
                className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-white border border-neutral-300 rounded-xs text-black placeholder:text-neutral-400 focus:outline-none focus:border-black"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-black text-white text-[11px] font-bold uppercase tracking-wider rounded-xs hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Apply
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
