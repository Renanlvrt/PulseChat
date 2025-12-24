import { useState, useEffect } from 'react';
import { wsService } from '../services/websocket';
import { useAuthStore, useConnectionStore } from '../stores';

interface LoginPageProps {
    onLoginSuccess: () => void;
}

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
    const [username, setUsername] = useState('');
    const [error, setError] = useState('');

    const { isAuthenticating, authError, isAuthenticated } = useAuthStore();
    const { connectionState } = useConnectionStore();

    // Connect on mount
    useEffect(() => {
        wsService.connect();
    }, []);

    // Handle successful authentication
    useEffect(() => {
        if (isAuthenticated) {
            onLoginSuccess();
        }
    }, [isAuthenticated, onLoginSuccess]);

    // Show auth errors
    useEffect(() => {
        if (authError) {
            setError(authError);
        }
    }, [authError]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        const trimmedUsername = username.trim();

        // Validation
        if (!trimmedUsername) {
            setError('Please enter a username');
            return;
        }

        if (trimmedUsername.length < 2) {
            setError('Username must be at least 2 characters');
            return;
        }

        if (trimmedUsername.length > 20) {
            setError('Username must be 20 characters or less');
            return;
        }

        if (!/^[a-zA-Z0-9_]+$/.test(trimmedUsername)) {
            setError('Username can only contain letters, numbers, and underscores');
            return;
        }

        if (connectionState !== 'connected') {
            setError('Not connected to server. Please wait...');
            return;
        }

        setError('');
        wsService.authenticate(trimmedUsername);
    };

    const isConnecting = connectionState === 'connecting' || connectionState === 'reconnecting';
    const isDisconnected = connectionState === 'disconnected';

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-500 via-primary-600 to-primary-800 p-4">
            {/* Background pattern */}
            <div className="absolute inset-0 opacity-10">
                <div className="absolute inset-0" style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.4'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
                }} />
            </div>

            <div className="relative w-full max-w-md">
                {/* Logo/Brand */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-white/20 backdrop-blur-sm mb-4">
                        <svg
                            className="w-12 h-12 text-white"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={1.5}
                                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                            />
                        </svg>
                    </div>
                    <h1 className="text-3xl font-bold text-white mb-2">PulseChat</h1>
                    <p className="text-white/80">Real-time messaging, beautifully simple</p>
                </div>

                {/* Login Card */}
                <div className="bg-white dark:bg-dark-surface1 rounded-2xl shadow-elevation-3 p-8">
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-6 text-center">
                        Join the conversation
                    </h2>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div>
                            <label
                                htmlFor="username"
                                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                            >
                                Choose a username
                            </label>
                            <input
                                id="username"
                                type="text"
                                value={username}
                                onChange={(e) => {
                                    setUsername(e.target.value);
                                    setError('');
                                }}
                                placeholder="e.g., john_doe"
                                className="input"
                                disabled={isAuthenticating}
                                autoComplete="off"
                                autoFocus
                                aria-describedby={error ? 'username-error' : undefined}
                                aria-invalid={!!error}
                            />

                            {error && (
                                <p
                                    id="username-error"
                                    className="mt-2 text-sm text-red-600 dark:text-red-400 flex items-center gap-1"
                                    role="alert"
                                >
                                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                    </svg>
                                    {error}
                                </p>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={isAuthenticating || isConnecting || isDisconnected}
                            className="btn-primary w-full py-3"
                        >
                            {isAuthenticating ? (
                                <>
                                    <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                    </svg>
                                    Joining...
                                </>
                            ) : isConnecting ? (
                                <>
                                    <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                    </svg>
                                    Connecting...
                                </>
                            ) : isDisconnected ? (
                                'Not connected'
                            ) : (
                                'Join Chat'
                            )}
                        </button>
                    </form>

                    {/* Connection status */}
                    <div className="mt-6 flex items-center justify-center gap-2 text-sm">
                        <span
                            className={`w-2 h-2 rounded-full ${connectionState === 'connected'
                                    ? 'bg-success-500'
                                    : connectionState === 'connecting' || connectionState === 'reconnecting'
                                        ? 'bg-yellow-500 animate-pulse'
                                        : 'bg-red-500'
                                }`}
                            aria-hidden="true"
                        />
                        <span className="text-gray-500 dark:text-gray-400">
                            {connectionState === 'connected' && 'Connected to server'}
                            {connectionState === 'connecting' && 'Connecting...'}
                            {connectionState === 'reconnecting' && 'Reconnecting...'}
                            {connectionState === 'disconnected' && 'Disconnected'}
                        </span>
                    </div>
                </div>

                {/* Footer */}
                <p className="text-center text-white/60 text-sm mt-6">
                    No account needed • Just pick a username and start chatting
                </p>
            </div>
        </div>
    );
}
