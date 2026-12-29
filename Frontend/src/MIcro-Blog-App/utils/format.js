const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const timeAgo = (value) => {
    const date = new Date(value);
    const diff = Date.now() - date.getTime();
    if (diff < MINUTE) return 'Just now';
    if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m ago`;
    if (diff < DAY) return `${Math.floor(diff / HOUR)}h ago`;
    if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}d ago`;
    return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

export const fullDate = (value) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

// Keywords are stored as one comma-separated string
export const parseKeywords = (keywords) => [
    ...new Set((keywords || '').split(',').map(k => k.trim().replace(/^#+/, '').toLowerCase()).filter(Boolean)),
];

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

// Only catches typing mistakes. The backend decides what is valid.
export const looksLikeEmail = (value) => /^\S+@\S+\.\S+$/.test(value.trim());
