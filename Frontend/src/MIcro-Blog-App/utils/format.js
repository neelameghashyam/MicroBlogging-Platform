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

export const countTopics = (posts) => {
    const counts = new Map();
    posts.forEach(post => parseKeywords(post.keywords).forEach(k => counts.set(k, (counts.get(k) || 0) + 1)));
    return [...counts].map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
};

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export const newestFirst = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
