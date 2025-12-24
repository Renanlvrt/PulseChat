import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Message, ChatMode } from '../types';

const MAX_MESSAGES_PER_CHANNEL = 500;
const PRUNE_THRESHOLD = 600;

interface MessageState {
    // State
    messagesByChannel: Record<string, Message[]>;
    currentMode: ChatMode;
    unreadCounts: Record<string, number>;

    // Computed
    getCurrentChannel: () => string;
    getCurrentMessages: () => Message[];

    // Actions
    addMessage: (channel: string, message: Message) => void;
    confirmMessage: (tempId: string, realId?: string) => void;
    failMessage: (tempId: string) => void;
    setMode: (mode: ChatMode) => void;
    markAsRead: (channel: string) => void;
    clearChannel: (channel: string) => void;
    clearAllMessages: () => void;
    incrementUnread: (channel: string) => void;
}

function getChannelKey(mode: ChatMode): string {
    switch (mode.type) {
        case 'broadcast':
            return 'broadcast';
        case 'private':
            return `dm:${mode.recipient}`;
        case 'group':
            return `group:${mode.groupName}`;
    }
}

export const useMessageStore = create<MessageState>()(
    persist(
        (set, get) => ({
            // Initial state
            messagesByChannel: {},
            currentMode: { type: 'broadcast' },
            unreadCounts: {},

            // Computed
            getCurrentChannel: () => getChannelKey(get().currentMode),

            getCurrentMessages: () => {
                const channel = getChannelKey(get().currentMode);
                return get().messagesByChannel[channel] || [];
            },

            // Actions
            addMessage: (channel, message) => set((state) => {
                const messages = [...(state.messagesByChannel[channel] || []), message];

                // Prune old messages if threshold exceeded
                if (messages.length > PRUNE_THRESHOLD) {
                    const toRemove = Math.floor(messages.length - MAX_MESSAGES_PER_CHANNEL);
                    messages.splice(0, toRemove);
                }

                return {
                    messagesByChannel: {
                        ...state.messagesByChannel,
                        [channel]: messages,
                    },
                };
            }),

            confirmMessage: (tempId, realId) => set((state) => {
                const newMessagesByChannel = { ...state.messagesByChannel };

                for (const channel of Object.keys(newMessagesByChannel)) {
                    const messages = newMessagesByChannel[channel];
                    const index = messages.findIndex(m => m.id === tempId);

                    if (index !== -1) {
                        newMessagesByChannel[channel] = messages.map(m =>
                            m.id === tempId
                                ? { ...m, id: realId || m.id, status: 'sent' as const, isOptimistic: false }
                                : m
                        );
                        break;
                    }
                }

                return { messagesByChannel: newMessagesByChannel };
            }),

            failMessage: (tempId) => set((state) => {
                const newMessagesByChannel = { ...state.messagesByChannel };

                for (const channel of Object.keys(newMessagesByChannel)) {
                    const messages = newMessagesByChannel[channel];
                    const index = messages.findIndex(m => m.id === tempId);

                    if (index !== -1) {
                        newMessagesByChannel[channel] = messages.map(m =>
                            m.id === tempId
                                ? { ...m, status: 'failed' as const }
                                : m
                        );
                        break;
                    }
                }

                return { messagesByChannel: newMessagesByChannel };
            }),

            setMode: (mode) => set({ currentMode: mode }),

            markAsRead: (channel) => set((state) => ({
                unreadCounts: {
                    ...state.unreadCounts,
                    [channel]: 0,
                },
            })),

            incrementUnread: (channel) => set((state) => ({
                unreadCounts: {
                    ...state.unreadCounts,
                    [channel]: (state.unreadCounts[channel] || 0) + 1,
                },
            })),

            clearChannel: (channel) => set((state) => {
                const { [channel]: _, ...rest } = state.messagesByChannel;
                return { messagesByChannel: rest };
            }),

            clearAllMessages: () => set({ messagesByChannel: {}, unreadCounts: {} }),
        }),
        {
            name: 'pulse-chat-messages',
            storage: createJSONStorage(() => sessionStorage),
            partialize: (state) => ({
                messagesByChannel: state.messagesByChannel,
                currentMode: state.currentMode,
            }),
        }
    )
);
