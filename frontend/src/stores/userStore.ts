import { create } from 'zustand';
import type { Group } from '../types';

interface UserState {
    // State
    onlineUsers: string[];
    groups: Group[];
    myGroups: string[];
    lastUserListUpdate: number;
    lastGroupListUpdate: number;

    // Actions
    setOnlineUsers: (users: string[]) => void;
    addUser: (username: string) => void;
    removeUser: (username: string) => void;
    setGroups: (groups: Group[]) => void;
    joinGroup: (groupName: string) => void;
    leaveGroup: (groupName: string) => void;
    updateGroupMembers: (groupName: string, count: number) => void;
    clearAll: () => void;
}

export const useUserStore = create<UserState>()((set) => ({
    // Initial state
    onlineUsers: [],
    groups: [],
    myGroups: [],
    lastUserListUpdate: 0,
    lastGroupListUpdate: 0,

    // Actions
    setOnlineUsers: (users) => set({
        onlineUsers: users,
        lastUserListUpdate: Date.now(),
    }),

    addUser: (username) => set((state) => ({
        onlineUsers: state.onlineUsers.includes(username)
            ? state.onlineUsers
            : [...state.onlineUsers, username],
    })),

    removeUser: (username) => set((state) => ({
        onlineUsers: state.onlineUsers.filter(u => u !== username),
    })),

    setGroups: (groups) => set((state) => ({
        groups: groups.map(g => ({
            ...g,
            isJoined: state.myGroups.includes(g.name),
        })),
        lastGroupListUpdate: Date.now(),
    })),

    joinGroup: (groupName) => set((state) => ({
        myGroups: state.myGroups.includes(groupName)
            ? state.myGroups
            : [...state.myGroups, groupName],
        groups: state.groups.map(g =>
            g.name === groupName ? { ...g, isJoined: true } : g
        ),
    })),

    leaveGroup: (groupName) => set((state) => ({
        myGroups: state.myGroups.filter(g => g !== groupName),
        groups: state.groups.map(g =>
            g.name === groupName ? { ...g, isJoined: false } : g
        ),
    })),

    updateGroupMembers: (groupName, count) => set((state) => ({
        groups: state.groups.map(g =>
            g.name === groupName ? { ...g, memberCount: count } : g
        ),
    })),

    clearAll: () => set({
        onlineUsers: [],
        groups: [],
        myGroups: [],
    }),
}));
