import { create } from 'zustand';
import type { FileInfo, DownloadProgress } from '../types';

interface FileState {
    // State
    availableFiles: FileInfo[];
    activeDownloads: Record<string, DownloadProgress>;
    lastFileListUpdate: number;

    // Actions
    setFiles: (files: FileInfo[]) => void;
    startDownload: (filename: string, totalSize: number) => void;
    updateDownloadProgress: (filename: string, receivedBytes: number) => void;
    completeDownload: (filename: string) => void;
    failDownload: (filename: string, error: string) => void;
    cancelDownload: (filename: string) => void;
    clearDownloads: () => void;
}

export const useFileStore = create<FileState>()((set) => ({
    // Initial state
    availableFiles: [],
    activeDownloads: {},
    lastFileListUpdate: 0,

    // Actions
    setFiles: (files) => set({
        availableFiles: files,
        lastFileListUpdate: Date.now(),
    }),

    startDownload: (filename, totalSize) => set((state) => ({
        activeDownloads: {
            ...state.activeDownloads,
            [filename]: {
                filename,
                totalSize,
                receivedBytes: 0,
                progress: 0,
                status: 'downloading',
            },
        },
    })),

    updateDownloadProgress: (filename, receivedBytes) => set((state) => {
        const download = state.activeDownloads[filename];
        if (!download) return state;

        const progress = Math.round((receivedBytes / download.totalSize) * 100);

        return {
            activeDownloads: {
                ...state.activeDownloads,
                [filename]: {
                    ...download,
                    receivedBytes,
                    progress,
                },
            },
        };
    }),

    completeDownload: (filename) => set((state) => {
        const download = state.activeDownloads[filename];
        if (!download) return state;

        return {
            activeDownloads: {
                ...state.activeDownloads,
                [filename]: {
                    ...download,
                    progress: 100,
                    status: 'complete',
                },
            },
        };
    }),

    failDownload: (filename, error) => set((state) => {
        const download = state.activeDownloads[filename];
        if (!download) return state;

        return {
            activeDownloads: {
                ...state.activeDownloads,
                [filename]: {
                    ...download,
                    status: 'error',
                    error,
                },
            },
        };
    }),

    cancelDownload: (filename) => set((state) => {
        const { [filename]: _, ...rest } = state.activeDownloads;
        return { activeDownloads: rest };
    }),

    clearDownloads: () => set({ activeDownloads: {} }),
}));
