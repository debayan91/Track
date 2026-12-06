import React, { useState } from 'react';

export default function LoginScreen({ onSignIn, onContinueOffline, isConfigured }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      setError(null);
      await onSignIn();
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to sign in with Google. Check Firebase Auth settings.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-white selection:bg-red-100">
      <div className="w-full max-w-sm flex flex-col items-center text-center">
        {/* Solid bright red square logo */}
        <div className="w-16 h-16 bg-[#E60000] rounded-sm shadow-md mb-6" />

        <h1 className="text-3xl font-black tracking-tight text-black uppercase mb-1">
          Track
        </h1>
        <p className="text-sm font-medium text-neutral-500 mb-8 max-w-xs">
          Minimalist, single-purpose daily binary tracker. Synchronized in real time.
        </p>

        {isConfigured ? (
          <div className="w-full flex flex-col gap-3">
            <button
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-black text-white hover:bg-neutral-800 active:scale-[0.98] py-3.5 px-4 rounded-sm font-bold text-sm tracking-wide transition-all shadow-sm cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#EA4335"
                      d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.4 9 5 12 5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5.1 3.7-8.8z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.8s.2-2.1.4-2.8L1.9 6.3C.7 8.7 0 10.8 0 12s.7 3.3 1.9 5.7l3.7-2.9z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.4-6.4-5.2L1.9 16c1.8 3.7 5.6 7 10.1 7z"
                    />
                  </svg>
                  <span>Sign in with Google</span>
                </>
              )}
            </button>

            {error && (
              <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded border border-red-200 mt-1">
                {error}
              </p>
            )}

            <button
              onClick={onContinueOffline}
              type="button"
              className="mt-2 text-xs font-semibold text-neutral-500 hover:text-black py-2 cursor-pointer transition-colors"
            >
              Continue in Offline / Local Mode
            </button>
          </div>
        ) : (
          <div className="w-full p-4 rounded border border-neutral-200 bg-neutral-50 text-left">
            <h2 className="text-xs font-bold uppercase tracking-wider text-black mb-1">
              Firebase Configuration Required
            </h2>
            <p className="text-xs text-neutral-600 mb-3 leading-relaxed">
              To enable cloud sync between MacBook and Android, create a Firebase project and add your credentials to a <code className="bg-neutral-200 px-1 py-0.5 rounded text-[11px]">.env</code> file (see <code className="bg-neutral-200 px-1 py-0.5 rounded text-[11px]">.env.example</code>).
            </p>
            <button
              onClick={onContinueOffline}
              className="w-full bg-black text-white hover:bg-neutral-800 py-2.5 px-4 rounded-sm font-bold text-xs uppercase tracking-wide transition-all cursor-pointer"
            >
              Start in Local / Offline Mode
            </button>
          </div>
        )}

        <div className="mt-12 text-[11px] text-neutral-400 font-mono">
          Installable PWA &middot; Offline-First
        </div>
      </div>
    </div>
  );
}
