// ==================== Base Types ====================

export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
export type MessageType = 'broadcast' | 'private' | 'group' | 'multicast' | 'system';
export type ChatMode =
    | { type: 'broadcast' }
    | { type: 'private'; recipient: string }
    | { type: 'group'; groupName: string };

// ==================== Message Types ====================

export interface BaseMessage {
    id: string;
    timestamp: number;
    status: MessageStatus;
    isOptimistic?: boolean;
}

export interface BroadcastMessage extends BaseMessage {
    type: 'broadcast';
    sender: string;
    content: string;
    isEcho?: boolean;
}

export interface PrivateMessage extends BaseMessage {
    type: 'private';
    sender: string;
    recipient: string;
    content: string;
}

export interface GroupMessage extends BaseMessage {
    type: 'group';
    group: string;
    sender: string;
    content: string;
}

export interface MulticastMessage extends BaseMessage {
    type: 'multicast';
    recipients: string[];
    sender: string;
    content: string;
}

export interface SystemMessage extends BaseMessage {
    type: 'system';
    content: string;
    eventType: 'userJoined' | 'userLeft' | 'groupCreated' | 'groupJoined' | 'groupLeft' | 'error' | 'info';
}

export type Message =
    | BroadcastMessage
    | PrivateMessage
    | GroupMessage
    | MulticastMessage
    | SystemMessage;

// ==================== User & Group Types ====================

export interface User {
    username: string;
    status: 'online' | 'offline';
    lastSeen?: number;
}

export interface Group {
    name: string;
    memberCount: number;
    isJoined: boolean;
}

export interface FileInfo {
    name: string;
    sizeBytes: number;
}

// ==================== WebSocket Message Types ====================

// Outgoing messages (Client → Bridge → Server)
export type OutgoingMessage =
    | { type: 'auth'; username: string }
    | { type: 'broadcast'; content: string }
    | { type: 'private'; recipient: string; content: string }
    | { type: 'groupMessage'; group: string; content: string }
    | { type: 'msgToMany'; recipients: string[]; content: string }
    | { type: 'joinGroup'; groupName: string }
    | { type: 'leaveGroup'; groupName: string }
    | { type: 'inviteToGroup'; group: string; users: string[] }
    | { type: 'listUsers' }
    | { type: 'listGroups' }
    | { type: 'listFiles' }
    | { type: 'downloadFile'; filename: string };

// Incoming events (Server → Bridge → Client)
export type IncomingEvent =
    | { type: 'welcome'; message: string }
    | { type: 'authResult'; success: boolean; error?: string }
    | { type: 'broadcast'; sender: string; content: string; timestamp: number; isEcho?: boolean }
    | { type: 'private'; sender: string; content: string; timestamp: number }
    | { type: 'groupMessage'; group: string; sender: string; content: string; timestamp: number }
    | { type: 'multicast'; recipients: string[]; sender: string; content: string; timestamp: number }
    | { type: 'userJoined'; username: string; timestamp: number }
    | { type: 'userLeft'; username: string; timestamp: number }
    | { type: 'userList'; users: string[] }
    | { type: 'groupList'; groups: Array<{ name: string; memberCount: number }> }
    | { type: 'groupCreated'; groupName: string }
    | { type: 'groupJoined'; groupName: string }
    | { type: 'groupLeft'; groupName: string }
    | { type: 'groupInvite'; groupName: string; invitedBy: string }
    | { type: 'fileList'; files: Array<{ name: string; sizeBytes: number }> }
    | { type: 'fileDownloadStart'; filename: string; size: number }
    | { type: 'fileDownloadChunk'; filename: string; data: ArrayBuffer; offset: number }
    | { type: 'fileDownloadComplete'; filename: string }
    | { type: 'error'; code: string; message: string }
    | { type: 'notification'; message: string; eventType: string };

// ==================== Store Types ====================

export interface AppNotification {
    id: string;
    type: 'userJoined' | 'userLeft' | 'groupInvite' | 'privateMessage' | 'mention' | 'error' | 'success' | 'info';
    title: string;
    message: string;
    timestamp: number;
    read: boolean;
}

export interface DownloadProgress {
    filename: string;
    totalSize: number;
    receivedBytes: number;
    progress: number;
    status: 'pending' | 'downloading' | 'complete' | 'error';
    error?: string;
}

// ==================== Utility Types ====================

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export interface QueuedMessage {
    id: string;
    message: OutgoingMessage;
    timestamp: number;
    retryCount: number;
}
