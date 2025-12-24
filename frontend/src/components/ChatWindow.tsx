import { useState, useRef, useEffect } from 'react';
import { useMessageStore, useAuthStore } from '../stores';
import { MessageList } from './MessageList';
import { MessageInput } from './MessageInput';
import { leaveGroup } from '../services/websocket';

export function ChatWindow() {
    const [showInfo, setShowInfo] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const { currentMode, getCurrentMessages, markAsRead, getCurrentChannel } = useMessageStore();
    const { username } = useAuthStore();

    const messages = getCurrentMessages();
    const channel = getCurrentChannel();

    // Mark as read when viewing
    useEffect(() => {
        markAsRead(channel);
    }, [channel, markAsRead]);

    // Auto-scroll to bottom on new messages
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages.length]);

    const getChannelTitle = () => {
        switch (currentMode.type) {
            case 'broadcast':
                return 'Broadcast';
            case 'private':
                return currentMode.recipient;
            case 'group':
                return currentMode.groupName;
        }
    };

    const getChannelDescription = () => {
        switch (currentMode.type) {
            case 'broadcast':
                return 'Messages to all online users';
            case 'private':
                return 'Private conversation';
            case 'group':
                return 'Group chat';
        }
    };

    const handleLeaveGroup = () => {
        if (currentMode.type === 'group') {
            leaveGroup(currentMode.groupName);
            useMessageStore.getState().setMode({ type: 'broadcast' });
        }
    };

    return (
        <div className="flex-1 flex flex-col bg-gray-50 dark:bg-dark-bg">
            {/* Header */}
            <header className="flex items-center justify-between px-4 py-3 bg-white dark:bg-dark-surface1 border-b border-gray-200 dark:border-dark-surface3 shadow-sm">
                <div className="flex items-center gap-3">
                    {/* Channel icon */}
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${currentMode.type === 'broadcast'
                            ? 'bg-primary-100 dark:bg-primary-900'
                            : currentMode.type === 'group'
                                ? 'bg-primary-100 dark:bg-primary-900'
                                : 'bg-primary-100 dark:bg-primary-900'
                        }`}>
                        {currentMode.type === 'broadcast' ? (
                            <svg className="w-5 h-5 text-primary-600 dark:text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                            </svg>
                        ) : currentMode.type === 'group' ? (
                            <svg className="w-5 h-5 text-primary-600 dark:text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                        ) : (
                            <span className="text-primary-600 dark:text-primary-400 font-medium">
                                {currentMode.recipient.charAt(0).toUpperCase()}
                            </span>
                        )}
                    </div>

                    <div>
                        <h2 className="font-semibold text-gray-900 dark:text-white">
                            {getChannelTitle()}
                        </h2>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                            {getChannelDescription()}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-1">
                    {currentMode.type === 'group' && (
                        <button
                            onClick={handleLeaveGroup}
                            className="btn-icon text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                            aria-label="Leave group"
                            title="Leave group"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                        </button>
                    )}
                    <button
                        onClick={() => setShowInfo(!showInfo)}
                        className="btn-icon"
                        aria-label="Channel info"
                        aria-expanded={showInfo}
                    >
                        <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </button>
                </div>
            </header>

            {/* Info panel */}
            {showInfo && (
                <div className="px-4 py-3 bg-primary-50 dark:bg-primary-900/20 border-b border-primary-100 dark:border-primary-800 animate-fade-in">
                    <div className="flex items-start gap-3">
                        <svg className="w-5 h-5 text-primary-600 dark:text-primary-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <div className="text-sm text-primary-900 dark:text-primary-100">
                            <p className="font-medium mb-1">Quick Commands</p>
                            <ul className="space-y-1 text-primary-700 dark:text-primary-300">
                                <li><code className="bg-primary-100 dark:bg-primary-800 px-1 rounded">/msg user message</code> - Private message</li>
                                <li><code className="bg-primary-100 dark:bg-primary-800 px-1 rounded">/join groupname</code> - Join/create group</li>
                                <li><code className="bg-primary-100 dark:bg-primary-800 px-1 rounded">/leave groupname</code> - Leave group</li>
                                <li><code className="bg-primary-100 dark:bg-primary-800 px-1 rounded">/list</code> - List online users</li>
                                <li><code className="bg-primary-100 dark:bg-primary-800 px-1 rounded">/files</code> - List shared files</li>
                            </ul>
                        </div>
                        <button
                            onClick={() => setShowInfo(false)}
                            className="btn-icon ml-auto"
                            aria-label="Close info"
                        >
                            <svg className="w-4 h-4 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>
            )}

            {/* Messages area */}
            <div className="flex-1 overflow-y-auto scrollbar-thin p-4">
                {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center">
                        <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-dark-surface2 flex items-center justify-center mb-4">
                            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-1">
                            No messages yet
                        </h3>
                        <p className="text-gray-500 dark:text-gray-400 max-w-xs">
                            {currentMode.type === 'broadcast'
                                ? 'Send a message to everyone online!'
                                : currentMode.type === 'group'
                                    ? `Start chatting in ${currentMode.groupName}`
                                    : `Start a conversation with ${currentMode.recipient}`
                            }
                        </p>
                    </div>
                ) : (
                    <MessageList messages={messages} currentUser={username || ''} />
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input area */}
            <MessageInput />
        </div>
    );
}
