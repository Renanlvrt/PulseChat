import { create } from 'zustand';
import type { ConnectionState, QueuedMessage, OutgoingMessage } from '../types';

const MAX_QUEUE_SIZE = 50;
const MAX_RECONNECT_ATTEMPTS = 10;
const RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 15000, 30000];

interface ConnectionState_Store {
    // Connection state
    connectionState: ConnectionState;
    reconnectAttempts: number;
    lastConnectedAt: number | null;
    lastDisconnectedAt: number | null;
    error: string | null;

    // Offline queue
    messageQueue: QueuedMessage[];

    // Actions
    setConnectionState: (state: ConnectionState) => void;
    setConnected: () => void;
    setDisconnected: (error?: string) => void;
    setReconnecting: () => void;
    incrementReconnectAttempts: () => void;
    resetReconnectAttempts: () => void;
    setError: (error: string | null) => void;

    // Queue actions
    enqueueMessage: (message: OutgoingMessage) => string;
    dequeueMessage: () => QueuedMessage | undefined;
    removeFromQueue: (id: string) => void;
    clearQueue: () => void;
    getNextReconnectDelay: () => number;

    // Computed
    isOnline: () => boolean;
    canReconnect: () => boolean;
    getQueueSize: () => number;
}

export const useConnectionStore = create<ConnectionState_Store>()((set, get) => ({
    // Initial state
    connectionState: 'disconnected',
    reconnectAttempts: 0,
    lastConnectedAt: null,
    lastDisconnectedAt: null,
    error: null,
    messageQueue: [],

    // Actions
    setConnectionState: (connectionState) => set({ connectionState }),

    setConnected: () => set({
        connectionState: 'connected',
        lastConnectedAt: Date.now(),
        error: null,
    }),

    setDisconnected: (error) => set({
        connectionState: 'disconnected',
        lastDisconnectedAt: Date.now(),
        error: error || null,
    }),

    setReconnecting: () => set({
        connectionState: 'reconnecting',
    }),

    incrementReconnectAttempts: () => set((state) => ({
        reconnectAttempts: state.reconnectAttempts + 1,
    })),

    resetReconnectAttempts: () => set({
        reconnectAttempts: 0,
    }),

    setError: (error) => set({ error }),

    // Queue actions
    enqueueMessage: (message) => {
        const id = `queued-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

        set((state) => {
            const queue = [...state.messageQueue];

            // Remove oldest if at capacity
            if (queue.length >= MAX_QUEUE_SIZE) {
                queue.shift();
            }

            queue.push({
                id,
                message,
                timestamp: Date.now(),
                retryCount: 0,
            });

            return { messageQueue: queue };
        });

        return id;
    },

    dequeueMessage: () => {
        const queue = get().messageQueue;
        if (queue.length === 0) return undefined;

        const [first, ...rest] = queue;
        set({ messageQueue: rest });
        return first;
    },

    removeFromQueue: (id) => set((state) => ({
        messageQueue: state.messageQueue.filter(m => m.id !== id),
    })),

    clearQueue: () => set({ messageQueue: [] }),

    getNextReconnectDelay: () => {
        const attempts = get().reconnectAttempts;
        return RECONNECT_DELAYS[Math.min(attempts, RECONNECT_DELAYS.length - 1)];
    },

    // Computed
    isOnline: () => get().connectionState === 'connected',

    canReconnect: () => get().reconnectAttempts < MAX_RECONNECT_ATTEMPTS,

    getQueueSize: () => get().messageQueue.length,
}));
