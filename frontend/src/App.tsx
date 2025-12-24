import { useState, useEffect } from 'react';
import { LoginPage, MainLayout, NotificationCenter } from './components';
import { useAuthStore } from './stores';

function App() {
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('pulse-chat-theme');
    if (saved) return saved === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const { isAuthenticated } = useAuthStore();
  const [showApp, setShowApp] = useState(isAuthenticated);

  // Apply dark mode class
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('pulse-chat-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  // Handle login success
  const handleLoginSuccess = () => {
    setShowApp(true);
  };

  // Listen for logout
  useEffect(() => {
    if (!isAuthenticated && showApp) {
      setShowApp(false);
    }
  }, [isAuthenticated, showApp]);

  return (
    <>
      {/* Theme toggle (floating button) */}
      <button
        onClick={() => setIsDark(!isDark)}
        className="fixed bottom-4 left-4 z-50 w-10 h-10 rounded-full bg-white dark:bg-dark-surface2 
                   shadow-elevation-2 flex items-center justify-center transition-transform 
                   hover:scale-110 active:scale-95"
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {isDark ? (
          <svg className="w-5 h-5 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" />
          </svg>
        ) : (
          <svg className="w-5 h-5 text-gray-700" fill="currentColor" viewBox="0 0 20 20">
            <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
          </svg>
        )}
      </button>

      {/* Notification center */}
      <NotificationCenter />

      {/* Main content */}
      {showApp ? (
        <MainLayout />
      ) : (
        <LoginPage onLoginSuccess={handleLoginSuccess} />
      )}
    </>
  );
}

export default App;
