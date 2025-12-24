import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface AuthState {
    // State
    username: string | null;
    isAuthenticated: boolean;
    isAuthenticating: boolean;
    authError: string | null;

    // Actions
    setUsername: (username: string) => void;
    setAuthenticated: (authenticated: boolean) => void;
    setAuthenticating: (authenticating: boolean) => void;
    setAuthError: (error: string | null) => void;
    login: (username: string) => void;
    logout: () => void;
    clearError: () => void;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            // Initial state
            username: null,
            isAuthenticated: false,
            isAuthenticating: false,
            authError: null,

            // Actions
            setUsername: (username) => set({ username }),

            setAuthenticated: (authenticated) => set({ isAuthenticated: authenticated }),

            setAuthenticating: (authenticating) => set({ isAuthenticating: authenticating }),

            setAuthError: (error) => set({ authError: error }),

            login: (username) => set({
                username,
                isAuthenticating: true,
                authError: null,
            }),

            logout: () => set({
                username: null,
                isAuthenticated: false,
                isAuthenticating: false,
                authError: null,
            }),

            clearError: () => set({ authError: null }),
        }),
        {
            name: 'pulse-chat-auth',
            storage: createJSONStorage(() => localStorage),
            partialize: (state) => ({ username: state.username }),
        }
    )
);
