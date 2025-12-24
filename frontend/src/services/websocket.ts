import type { OutgoingMessage, IncomingEvent, Message } from '../types';
import { useAuthStore } from '../stores/authStore';
import { useMessageStore } from '../stores/messageStore';
import { useUserStore } from '../stores/userStore';
import { useConnectionStore } from '../stores/connectionStore';
import { useFileStore } from '../stores/fileStore';
import { notify } from '../stores/notificationStore';

// Configuration
const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3001';

class WebSocketService {
    private socket: WebSocket | null = null;
    private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
    private isIntentionalClose = false;

    connect(): void {
        if (this.socket?.readyState === WebSocket.OPEN) {
            console.log('[WS] Already connected');
            return;
        }

        const connectionStore = useConnectionStore.getState();
        connectionStore.setConnectionState('connecting');

        try {
            this.socket = new WebSocket(WS_URL);
            this.setupEventHandlers();
        } catch (error) {
            console.error('[WS] Connection error:', error);
            connectionStore.setDisconnected('Failed to create WebSocket connection');
            this.scheduleReconnect();
        }
    }

    private setupEventHandlers(): void {
        if (!this.socket) return;

        this.socket.onopen = () => {
            console.log('[WS] Connected');
            const connectionStore = useConnectionStore.getState();
            connectionStore.setConnected();
            connectionStore.resetReconnectAttempts();

            // Start heartbeat
            this.startHeartbeat();

            // Flush queued messages
            this.flushQueue();

            // Auto-authenticate if we have a saved username
            const authStore = useAuthStore.getState();
            if (authStore.username && !authStore.isAuthenticated) {
                this.send({ type: 'auth', username: authStore.username });
            }
        };

        this.socket.onmessage = (event) => {
            try {
                const data: IncomingEvent = JSON.parse(event.data);
                this.handleMessage(data);
            } catch (error) {
                console.error('[WS] Failed to parse message:', error);
            }
        };

        this.socket.onclose = (event) => {
            console.log('[WS] Disconnected:', event.code, event.reason);
            this.cleanup();

            const connectionStore = useConnectionStore.getState();
            connectionStore.setDisconnected(event.reason || undefined);

            if (!this.isIntentionalClose) {
                this.scheduleReconnect();
            }
        };

        this.socket.onerror = (error) => {
            console.error('[WS] Error:', error);
            const connectionStore = useConnectionStore.getState();
            connectionStore.setError('WebSocket connection error');
        };
    }

    private handleMessage(event: IncomingEvent): void {
        const messageStore = useMessageStore.getState();
        const userStore = useUserStore.getState();
        const authStore = useAuthStore.getState();
        const fileStore = useFileStore.getState();

        switch (event.type) {
            case 'welcome':
                console.log('[WS] Welcome:', event.message);
                break;

            case 'authResult':
                if (event.success) {
                    authStore.setAuthenticated(true);
                    authStore.setAuthenticating(false);
                    notify.success('Connected', `Welcome, ${authStore.username}!`);

                    // Request initial data
                    this.send({ type: 'listUsers' });
                    this.send({ type: 'listGroups' });
                    this.send({ type: 'listFiles' });
                } else {
                    authStore.setAuthError(event.error || 'Authentication failed');
                    authStore.setAuthenticating(false);
                }
                break;

            case 'broadcast':
                const broadcastMsg: Message = {
                    id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                    type: 'broadcast',
                    sender: event.sender,
                    content: event.content,
                    timestamp: event.timestamp || Date.now(),
                    status: 'delivered',
                    isEcho: event.isEcho || event.sender === 'You',
                };

                // If it's an echo, confirm our optimistic update
                if (broadcastMsg.isEcho) {
                    // Don't add duplicate - the optimistic update is already there
                } else {
                    messageStore.addMessage('broadcast', broadcastMsg);
                }
                break;

            case 'private':
                const privateMsg: Message = {
                    id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                    type: 'private',
                    sender: event.sender,
                    recipient: authStore.username || '',
                    content: event.content,
                    timestamp: event.timestamp || Date.now(),
                    status: 'delivered',
                };
                const dmChannel = `dm:${event.sender}`;
                messageStore.addMessage(dmChannel, privateMsg);

                // Notify if not current channel
                if (messageStore.getCurrentChannel() !== dmChannel) {
                    messageStore.incrementUnread(dmChannel);
                    notify.privateMessage(event.sender);
                }
                break;

            case 'groupMessage':
                const groupMsg: Message = {
                    id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                    type: 'group',
                    group: event.group,
                    sender: event.sender,
                    content: event.content,
                    timestamp: event.timestamp || Date.now(),
                    status: 'delivered',
                };
                const groupChannel = `group:${event.group}`;
                messageStore.addMessage(groupChannel, groupMsg);

                // Notify if not current channel
                if (messageStore.getCurrentChannel() !== groupChannel) {
                    messageStore.incrementUnread(groupChannel);
                }
                break;

            case 'userJoined':
                userStore.addUser(event.username);
                const joinMsg: Message = {
                    id: `sys-${Date.now()}`,
                    type: 'system',
                    content: `${event.username} has joined`,
                    timestamp: event.timestamp || Date.now(),
                    status: 'delivered',
                    eventType: 'userJoined',
                };
                messageStore.addMessage('broadcast', joinMsg);
                notify.userJoined(event.username);
                break;

            case 'userLeft':
                userStore.removeUser(event.username);
                const leaveMsg: Message = {
                    id: `sys-${Date.now()}`,
                    type: 'system',
                    content: `${event.username} has left`,
                    timestamp: event.timestamp || Date.now(),
                    status: 'delivered',
                    eventType: 'userLeft',
                };
                messageStore.addMessage('broadcast', leaveMsg);
                notify.userLeft(event.username);
                break;

            case 'userList':
                userStore.setOnlineUsers(event.users);
                break;

            case 'groupList':
                userStore.setGroups(event.groups.map(g => ({
                    name: g.name,
                    memberCount: g.memberCount,
                    isJoined: false,
                })));
                break;

            case 'groupCreated':
            case 'groupJoined':
                userStore.joinGroup(event.groupName);
                notify.success('Group', `Joined ${event.groupName}`);
                break;

            case 'groupLeft':
                userStore.leaveGroup(event.groupName);
                notify.info('Group', `Left ${event.groupName}`);
                break;

            case 'groupInvite':
                userStore.joinGroup(event.groupName);
                notify.groupInvite(event.groupName, event.invitedBy);
                break;

            case 'fileList':
                fileStore.setFiles(event.files);
                break;

            case 'fileDownloadStart':
                fileStore.startDownload(event.filename, event.size);
                break;

            case 'fileDownloadComplete':
                fileStore.completeDownload(event.filename);
                notify.success('Download Complete', event.filename);
                break;

            case 'error':
                notify.error('Error', event.message);
                break;

            case 'notification':
                notify.info('Notification', event.message);
                break;

            default:
                console.log('[WS] Unhandled event:', event);
        }
    }

    send(message: OutgoingMessage): boolean {
        if (this.socket?.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify(message));
            return true;
        }

        // Queue message if not connected
        const connectionStore = useConnectionStore.getState();
        connectionStore.enqueueMessage(message);
        return false;
    }

    private flushQueue(): void {
        const connectionStore = useConnectionStore.getState();

        while (connectionStore.getQueueSize() > 0) {
            const queued = connectionStore.dequeueMessage();
            if (queued) {
                this.send(queued.message);
            }
        }
    }

    private startHeartbeat(): void {
        this.heartbeatInterval = setInterval(() => {
            if (this.socket?.readyState === WebSocket.OPEN) {
                // Send a ping (or any lightweight message)
                // The bridge should handle this silently
            }
        }, 30000);
    }

    private scheduleReconnect(): void {
        const connectionStore = useConnectionStore.getState();

        if (!connectionStore.canReconnect()) {
            console.log('[WS] Max reconnect attempts reached');
            notify.error('Connection Lost', 'Unable to reconnect. Please refresh the page.');
            return;
        }

        connectionStore.setReconnecting();
        connectionStore.incrementReconnectAttempts();

        const delay = connectionStore.getNextReconnectDelay();
        console.log(`[WS] Reconnecting in ${delay}ms...`);

        this.reconnectTimeout = setTimeout(() => {
            this.connect();
        }, delay);
    }

    private cleanup(): void {
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
            this.heartbeatInterval = null;
        }
        if (this.reconnectTimeout) {
            clearTimeout(this.reconnectTimeout);
            this.reconnectTimeout = null;
        }
    }

    disconnect(): void {
        this.isIntentionalClose = true;
        this.cleanup();

        if (this.socket) {
            this.socket.close();
            this.socket = null;
        }

        const connectionStore = useConnectionStore.getState();
        connectionStore.setDisconnected();
    }

    authenticate(username: string): void {
        const authStore = useAuthStore.getState();
        authStore.login(username);
        this.send({ type: 'auth', username });
    }
}

// Singleton instance
export const wsService = new WebSocketService();

// Helper functions for sending messages
export const sendBroadcast = (content: string) => {
    wsService.send({ type: 'broadcast', content });
};

export const sendPrivate = (recipient: string, content: string) => {
    wsService.send({ type: 'private', recipient, content });
};

export const sendGroupMessage = (group: string, content: string) => {
    wsService.send({ type: 'groupMessage', group, content });
};

export const joinGroup = (groupName: string) => {
    wsService.send({ type: 'joinGroup', groupName });
};

export const leaveGroup = (groupName: string) => {
    wsService.send({ type: 'leaveGroup', groupName });
};

export const requestUserList = () => {
    wsService.send({ type: 'listUsers' });
};

export const requestGroupList = () => {
    wsService.send({ type: 'listGroups' });
};

export const requestFileList = () => {
    wsService.send({ type: 'listFiles' });
};

export const downloadFile = (filename: string) => {
    wsService.send({ type: 'downloadFile', filename });
};
