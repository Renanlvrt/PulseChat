import { useState } from 'react';
import { Sidebar } from './Sidebar';
import { ChatWindow } from './ChatWindow';
import { useAuthStore, useConnectionStore } from '../stores';
import { wsService } from '../services/websocket';

export function MainLayout() {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const { username } = useAuthStore();
    const { connectionState, error } = useConnectionStore();

    const handleLogout = () => {
        wsService.disconnect();
        useAuthStore.getState().logout();
    };

    return (
        <div className="h-screen flex flex-col bg-gray-100 dark:bg-dark-bg">
            {/* Connection status banner */}
            {connectionState !== 'connected' && (
                <div
                    className={`px-4 py-2 text-center text-sm font-medium ${connectionState === 'reconnecting'
                            ? 'bg-yellow-500 text-yellow-900'
                            : 'bg-red-500 text-white'
                        }`}
                    role="alert"
                >
                    <div className="flex items-center justify-center gap-2">
                        {connectionState === 'reconnecting' ? (
                            <>
                                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                                Reconnecting...
                            </>
                        ) : (
                            <>
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                                {error || 'Disconnected from server'}
                                <button
                                    onClick={() => wsService.connect()}
                                    className="underline hover:no-underline ml-2"
                                >
                                    Retry
                                </button>
                            </>
                        )}
                    </div>
                </div>
            )}

            <div className="flex-1 flex overflow-hidden">
                {/* Mobile sidebar overlay */}
                {sidebarOpen && (
                    <div
                        className="fixed inset-0 bg-black/50 z-20 lg:hidden"
                        onClick={() => setSidebarOpen(false)}
                        aria-hidden="true"
                    />
                )}

                {/* Sidebar */}
                <aside
                    className={`
            fixed inset-y-0 left-0 z-30 w-80 transform transition-transform duration-300 ease-in-out
            lg:relative lg:translate-x-0 lg:w-88
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          `}
                >
                    <Sidebar
                        username={username || 'User'}
                        onClose={() => setSidebarOpen(false)}
                        onLogout={handleLogout}
                    />
                </aside>

                {/* Main chat area */}
                <main className="flex-1 flex flex-col min-w-0">
                    {/* Mobile header */}
                    <header className="lg:hidden flex items-center gap-4 px-4 py-3 bg-white dark:bg-dark-surface1 border-b border-gray-200 dark:border-dark-surface3">
                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="btn-icon"
                            aria-label="Open sidebar"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>
                        <h1 className="text-lg font-semibold text-gray-900 dark:text-white">PulseChat</h1>
                    </header>

                    <ChatWindow />
                </main>
            </div>
        </div>
    );
}
