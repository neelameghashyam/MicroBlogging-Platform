import { Moon, Sun } from 'lucide-react';
import useTheme from '../../hooks/useTheme';

// showLabel: for menus, where the text is visible
export default function ThemeButton({ className, size = 18, showLabel = false }) {
    const { theme, toggleTheme } = useTheme();
    const label = theme === 'dark' ? 'Light mode' : 'Dark mode';
    const Icon = theme === 'dark' ? Sun : Moon;

    return (
        <button type="button" className={className} onClick={toggleTheme} {...(!showLabel && { 'aria-label': label, title: label })}>
            <Icon size={size} aria-hidden="true" />{showLabel && label}
        </button>
    );
}
