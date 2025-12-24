import { create } from 'zustand';
import type { AppNotification } from '../types';

const MAX_NOTIFICATIONS = 50;
const AUTO_DISMISS_DELAY = 5000;

interface NotificationState {
    // State
    notifications: AppNotification[];

    // Actions
    addNotification: (notification: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) => string;
    markAsRead: (id: string) => void;
    markAllAsRead: () => void;
    dismissNotification: (id: string) => void;
    clearAll: () => void;

    // Computed
    getUnreadCount: () => number;
}

export const useNotificationStore = create<NotificationState>()((set, get) => ({
    // Initial state
    notifications: [],

    // Actions
    addNotification: (notification) => {
        const id = `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

        set((state) => {
            const notifications = [
                {
                    ...notification,
                    id,
                    timestamp: Date.now(),
                    read: false,
                },
                ...state.notifications,
            ];

            // Keep only last N notifications
            if (notifications.length > MAX_NOTIFICATIONS) {
                notifications.pop();
            }

            return { notifications };
        });

        // Auto-dismiss after delay (for toasts)
        if (notification.type === 'success' || notification.type === 'info') {
            setTimeout(() => {
                get().dismissNotification(id);
            }, AUTO_DISMISS_DELAY);
        }

        return id;
    },

    markAsRead: (id) => set((state) => ({
        notifications: state.notifications.map(n =>
            n.id === id ? { ...n, read: true } : n
        ),
    })),

    markAllAsRead: () => set((state) => ({
        notifications: state.notifications.map(n => ({ ...n, read: true })),
    })),

    dismissNotification: (id) => set((state) => ({
        notifications: state.notifications.filter(n => n.id !== id),
    })),

    clearAll: () => set({ notifications: [] }),

    // Computed
    getUnreadCount: () => get().notifications.filter(n => !n.read).length,
}));

// Helper function to quickly add notifications
export const notify = {
    success: (title: string, message: string) => {
        return useNotificationStore.getState().addNotification({
            type: 'success',
            title,
            message,
        });
    },

    error: (title: string, message: string) => {
        return useNotificationStore.getState().addNotification({
            type: 'error',
            title,
            message,
        });
    },

    info: (title: string, message: string) => {
        return useNotificationStore.getState().addNotification({
            type: 'info',
            title,
            message,
        });
    },

    userJoined: (username: string) => {
        return useNotificationStore.getState().addNotification({
            type: 'userJoined',
            title: 'User Online',
            message: `${username} has joined the chat`,
        });
    },

    userLeft: (username: string) => {
        return useNotificationStore.getState().addNotification({
            type: 'userLeft',
            title: 'User Offline',
            message: `${username} has left the chat`,
        });
    },

    privateMessage: (sender: string) => {
        return useNotificationStore.getState().addNotification({
            type: 'privateMessage',
            title: 'Private Message',
            message: `New message from ${sender}`,
        });
    },

    groupInvite: (groupName: string, invitedBy: string) => {
        return useNotificationStore.getState().addNotification({
            type: 'groupInvite',
            title: 'Group Invite',
            message: `${invitedBy} invited you to ${groupName}`,
        });
    },
};
