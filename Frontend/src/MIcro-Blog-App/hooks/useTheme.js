import { useSyncExternalStore } from 'react';

// 'light' or 'dark'. Follows the device until the user picks one; the choice is kept in this browser.
// index.html sets data-theme before the page is drawn, with the same rule, so there is no flash.
const KEY = 'theme';
const listeners = new Set();
const device = window.matchMedia?.('(prefers-color-scheme: dark)');

const readChoice = () => {
    try {
        const choice = localStorage.getItem(KEY);
        return ['light', 'dark'].includes(choice) ? choice : null;
    } catch {
        return null; // storage can be blocked
    }
};

const current = () => document.documentElement.dataset.theme || 'light';

const show = (theme) => {
    document.documentElement.dataset.theme = theme;
    listeners.forEach(listener => listener());
};

const sync = () => show(readChoice() || (device?.matches ? 'dark' : 'light'));

sync();
device?.addEventListener?.('change', sync);
// Changed in another tab
window.addEventListener('storage', (e) => (e.key === KEY || e.key === null) && sync());

const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

const toggleTheme = () => {
    const theme = current() === 'dark' ? 'light' : 'dark';
    try {
        localStorage.setItem(KEY, theme);
    } catch {
        // Still changes for this visit
    }
    show(theme);
};

export default function useTheme() {
    return { theme: useSyncExternalStore(subscribe, current), toggleTheme };
}
