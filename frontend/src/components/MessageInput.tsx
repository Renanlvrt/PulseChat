import { useState, useRef, useEffect, useCallback } from 'react';
import { useMessageStore, useAuthStore } from '../stores';
import {
    sendBroadcast,
    sendPrivate,
    sendGroupMessage,
    wsService,
} from '../services/websocket';
import type { Message } from '../types';

export function MessageInput() {
    const [message, setMessage] = useState('');
    const [isSending, setIsSending] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const { currentMode, addMessage, getCurrentChannel } = useMessageStore();
    const { username } = useAuthStore();

    // Auto-resize textarea
    useEffect(() => {
        const textarea = textareaRef.current;
        if (textarea) {
            textarea.style.height = 'auto';
            textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
        }
    }, [message]);

    const handleSend = useCallback(() => {
        const trimmedMessage = message.trim();
        if (!trimmedMessage || isSending) return;

        // Check for commands
        if (trimmedMessage.startsWith('/')) {
            handleCommand(trimmedMessage);
            setMessage('');
            return;
        }

        setIsSending(true);

        // Create optimistic message
        const tempId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const channel = getCurrentChannel();

        const optimisticMessage: Message = {
            id: tempId,
            type: currentMode.type === 'broadcast' ? 'broadcast'
                : currentMode.type === 'private' ? 'private'
                    : 'group',
            sender: username || 'You',
            content: trimmedMessage,
            timestamp: Date.now(),
            status: 'pending',
            isOptimistic: true,
            ...(currentMode.type === 'private' && { recipient: currentMode.recipient }),
            ...(currentMode.type === 'group' && { group: currentMode.groupName }),
        } as Message;

        // Add optimistic message to store
        addMessage(channel, optimisticMessage);

        // Send based on mode
        let sent = false;
        switch (currentMode.type) {
            case 'broadcast':
                sent = wsService.send({ type: 'broadcast', content: trimmedMessage });
                break;
            case 'private':
                sent = wsService.send({ type: 'private', recipient: currentMode.recipient, content: trimmedMessage });
                break;
            case 'group':
                sent = wsService.send({ type: 'groupMessage', group: currentMode.groupName, content: trimmedMessage });
                break;
        }

        // Update message status
        if (!sent) {
            // Message was queued (offline)
            useMessageStore.getState().confirmMessage(tempId);
        } else {
            // Assume sent successfully (server will confirm)
            setTimeout(() => {
                useMessageStore.getState().confirmMessage(tempId);
            }, 100);
        }

        setMessage('');
        setIsSending(false);
        textareaRef.current?.focus();
    }, [message, isSending, currentMode, username, addMessage, getCurrentChannel]);

    const handleCommand = (cmd: string) => {
        const parts = cmd.split(' ');
        const command = parts[0].toLowerCase();

        switch (command) {
            case '/msg':
                if (parts.length >= 3) {
                    const recipient = parts[1];
                    const content = parts.slice(2).join(' ');
                    sendPrivate(recipient, content);
                }
                break;

            case '/join':
                if (parts.length >= 2) {
                    const groupName = parts[1];
                    wsService.send({ type: 'joinGroup', groupName });
                }
                break;

            case '/leave':
                if (parts.length >= 2) {
                    const groupName = parts[1];
                    wsService.send({ type: 'leaveGroup', groupName });
                }
                break;

            case '/list':
                wsService.send({ type: 'listUsers' });
                break;

            case '/groups':
                wsService.send({ type: 'listGroups' });
                break;

            case '/files':
                wsService.send({ type: 'listFiles' });
                break;

            case '/download':
                if (parts.length >= 2) {
                    const filename = parts[1];
                    wsService.send({ type: 'downloadFile', filename });
                }
                break;

            default:
                // Send unknown commands to server (it will handle errors)
                sendBroadcast(cmd);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const getModeIndicator = () => {
        switch (currentMode.type) {
            case 'broadcast':
                return 'Message everyone...';
            case 'private':
                return `Message ${currentMode.recipient}...`;
            case 'group':
                return `Message ${currentMode.groupName}...`;
        }
    };

    return (
        <div className="px-4 py-3 bg-white dark:bg-dark-surface1 border-t border-gray-200 dark:border-dark-surface3">
            <div className="flex items-end gap-3">
                {/* Attachment button */}
                <button
                    className="btn-icon flex-shrink-0 mb-1"
                    aria-label="Add attachment"
                    title="Attachments"
                >
                    <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                </button>

                {/* Input field */}
                <div className="flex-1 relative">
                    <textarea
                        ref={textareaRef}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={getModeIndicator()}
                        rows={1}
                        className="w-full px-4 py-3 pr-12 rounded-2xl bg-gray-100 dark:bg-dark-surface2 
                       border-none text-gray-900 dark:text-white
                       placeholder:text-gray-400 dark:placeholder:text-gray-500
                       focus:outline-none focus:ring-2 focus:ring-primary-500 focus:bg-white dark:focus:bg-dark-surface3
                       resize-none transition-all duration-150"
                        style={{ minHeight: '48px', maxHeight: '120px' }}
                        aria-label="Message input"
                    />

                    {/* Emoji button (inside input) */}
                    <button
                        className="absolute right-3 bottom-3 btn-icon p-1"
                        aria-label="Add emoji"
                        title="Emoji"
                    >
                        <svg className="w-5 h-5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </button>
                </div>

                {/* Send button */}
                <button
                    onClick={handleSend}
                    disabled={!message.trim() || isSending}
                    className={`flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center transition-all duration-150
            ${message.trim()
                            ? 'bg-primary-500 text-white hover:bg-primary-600 active:scale-95'
                            : 'bg-gray-200 dark:bg-dark-surface3 text-gray-400 cursor-not-allowed'
                        }`}
                    aria-label="Send message"
                >
                    {isSending ? (
                        <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                    ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                    )}
                </button>
            </div>

            {/* Mode indicator */}
            <div className="flex items-center gap-2 mt-2 text-xs text-gray-400 dark:text-gray-500">
                <span className={`px-2 py-0.5 rounded-full ${currentMode.type === 'broadcast'
                        ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400'
                        : currentMode.type === 'group'
                            ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400'
                            : 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400'
                    }`}>
                    {currentMode.type === 'broadcast' && '📢 Broadcast'}
                    {currentMode.type === 'group' && `👥 ${currentMode.groupName}`}
                    {currentMode.type === 'private' && `🔒 ${currentMode.recipient}`}
                </span>
                <span>Press Enter to send, Shift+Enter for new line</span>
            </div>
        </div>
    );
}
