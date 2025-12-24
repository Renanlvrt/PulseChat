import type { Message } from '../types';
import clsx from 'clsx';

interface MessageListProps {
    messages: Message[];
    currentUser: string;
}

export function MessageList({ messages, currentUser }: MessageListProps) {
    // Group messages by sender and time (within 2 minutes)
    const groupedMessages = groupMessages(messages);

    return (
        <div className="space-y-4" role="log" aria-label="Chat messages">
            {groupedMessages.map((group, groupIndex) => (
                <MessageGroup
                    key={group.id}
                    messages={group.messages}
                    currentUser={currentUser}
                    showTimestamp={groupIndex === groupedMessages.length - 1 ||
                        groupedMessages[groupIndex + 1]?.messages[0]?.timestamp - group.messages[group.messages.length - 1].timestamp > 300000}
                />
            ))}
        </div>
    );
}

interface MessageGroupType {
    id: string;
    sender: string;
    messages: Message[];
}

function groupMessages(messages: Message[]): MessageGroupType[] {
    const groups: MessageGroupType[] = [];

    messages.forEach((message) => {
        const sender = getSender(message);
        const lastGroup = groups[groups.length - 1];

        // Group if same sender and within 2 minutes
        if (
            lastGroup &&
            lastGroup.sender === sender &&
            message.timestamp - lastGroup.messages[lastGroup.messages.length - 1].timestamp < 120000
        ) {
            lastGroup.messages.push(message);
        } else {
            groups.push({
                id: message.id,
                sender,
                messages: [message],
            });
        }
    });

    return groups;
}

function getSender(message: Message): string {
    switch (message.type) {
        case 'broadcast':
        case 'private':
        case 'group':
        case 'multicast':
            return message.sender;
        case 'system':
            return '__system__';
        default:
            return '__unknown__';
    }
}

interface MessageGroupProps {
    messages: Message[];
    currentUser: string;
    showTimestamp: boolean;
}

function MessageGroup({ messages, currentUser, showTimestamp }: MessageGroupProps) {
    const firstMessage = messages[0];
    const sender = getSender(firstMessage);
    const isSent = sender === currentUser || sender === 'You';
    const isSystem = sender === '__system__';

    if (isSystem) {
        return (
            <div className="flex justify-center">
                {messages.map((message) => (
                    <SystemMessage key={message.id} message={message as Message & { type: 'system' }} />
                ))}
            </div>
        );
    }

    return (
        <div className={clsx('flex flex-col gap-1', isSent ? 'items-end' : 'items-start')}>
            {/* Sender name (for received messages) */}
            {!isSent && (
                <div className="flex items-center gap-2 ml-1">
                    <div className="avatar avatar-sm text-xs">
                        {sender.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        {sender}
                    </span>
                </div>
            )}

            {/* Messages */}
            <div className={clsx('flex flex-col gap-0.5', isSent ? 'items-end' : 'items-start pl-10')}>
                {messages.map((message, index) => (
                    <MessageBubble
                        key={message.id}
                        message={message}
                        isSent={isSent}
                        isFirst={index === 0}
                        isLast={index === messages.length - 1}
                    />
                ))}
            </div>

            {/* Timestamp */}
            {showTimestamp && (
                <time
                    className={clsx(
                        'text-xs text-gray-400 dark:text-gray-500 mt-1',
                        isSent ? 'mr-1' : 'ml-11'
                    )}
                    dateTime={new Date(messages[messages.length - 1].timestamp).toISOString()}
                >
                    {formatTime(messages[messages.length - 1].timestamp)}
                </time>
            )}
        </div>
    );
}

interface MessageBubbleProps {
    message: Message;
    isSent: boolean;
    isFirst: boolean;
    isLast: boolean;
}

function MessageBubble({ message, isSent, isFirst, isLast }: MessageBubbleProps) {
    const content = getContent(message);
    const prefix = getPrefix(message);

    return (
        <div
            className={clsx(
                'max-w-[75%] md:max-w-[60%] px-4 py-2 animate-message-in',
                isSent ? 'bubble-sent' : 'bubble-received',
                // Adjust border radius for grouped messages
                !isFirst && isSent && 'rounded-tr-lg',
                !isFirst && !isSent && 'rounded-tl-lg',
                !isLast && isSent && 'rounded-br-lg',
                !isLast && !isSent && 'rounded-bl-lg',
            )}
        >
            {/* Prefix for special message types */}
            {prefix && (
                <span className={clsx(
                    'text-xs font-medium block mb-1',
                    isSent ? 'text-white/80' : 'text-gray-500 dark:text-gray-400'
                )}>
                    {prefix}
                </span>
            )}

            {/* Message content */}
            <p className="text-sm whitespace-pre-wrap break-words">{content}</p>

            {/* Status indicator for sent messages */}
            {isSent && (
                <div className="flex items-center justify-end gap-1 mt-1">
                    <StatusIcon status={message.status} />
                </div>
            )}
        </div>
    );
}

function getContent(message: Message): string {
    switch (message.type) {
        case 'broadcast':
        case 'private':
        case 'group':
        case 'multicast':
        case 'system':
            return message.content;
        default:
            return '';
    }
}

function getPrefix(message: Message): string | null {
    switch (message.type) {
        case 'private':
            return '[Private]';
        case 'group':
            return `[${message.group}]`;
        case 'multicast':
            return `[To: ${message.recipients.join(', ')}]`;
        default:
            return null;
    }
}

function SystemMessage({ message }: { message: Message & { type: 'system' } }) {
    const icon = message.eventType === 'userJoined' ? (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
        </svg>
    ) : message.eventType === 'userLeft' ? (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6" />
        </svg>
    ) : (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    );

    return (
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-dark-surface2 rounded-full text-gray-500 dark:text-gray-400 text-sm animate-fade-in">
            {icon}
            <span>{message.content}</span>
        </div>
    );
}

function StatusIcon({ status }: { status: string }) {
    if (status === 'pending') {
        return (
            <svg className="w-3.5 h-3.5 text-white/50" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            </svg>
        );
    }

    if (status === 'failed') {
        return (
            <svg className="w-3.5 h-3.5 text-red-300" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
        );
    }

    // Single check for sent/delivered
    return (
        <svg className="w-3.5 h-3.5 text-white/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
    );
}

function formatTime(timestamp: number): string {
    const date = new Date(timestamp);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffDays === 1) {
        return `Yesterday ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } else if (diffDays < 7) {
        return date.toLocaleDateString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    } else {
        return date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
}
