import { useCallback, useEffect, useState } from 'react';
import axios from '../config/axios';
import '../css/userSwitcher.css';

const RECENT_KEY = 'devRecentUsers';
const PAGE_SIZE = 8;
const ROLES = ['all', 'admin', 'moderator', 'user'];
// Pages that make no sense to stay on after switching
const REDIRECT_PATHS = ['/', '/login', '/register', '/profile-creation', '/forbidden'];

const readRecent = () => {
    try {
        const ids = JSON.parse(localStorage.getItem(RECENT_KEY));
        return Array.isArray(ids) ? ids : [];
    } catch {
        return [];
    }
};

// Development only: log in as any user without a password
export default function UserSwitcher({ currentUserId }) {
    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState('users');
    const [users, setUsers] = useState([]);
    const [search, setSearch] = useState('');
    const [role, setRole] = useState('all');
    const [showAll, setShowAll] = useState(false);
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');

    const loadUsers = useCallback(async () => {
        setError('');
        try {
            const response = await axios.get('/api/dev/users');
            setUsers(response.data);
        } catch (err) {
            setError(err.response?.status === 404
                ? 'Switcher is off. Set ENABLE_DEV_SWITCHER=true in Backend/.env and restart the backend.'
                : err.response?.data?.error || 'Could not reach the backend.');
        }
    }, []);

    useEffect(() => {
        if (!open) return;
        loadUsers();
        const onKeyDown = (e) => e.key === 'Escape' && setOpen(false);
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, loadUsers]);

    const switchTo = async (user) => {
        setError('');
        try {
            const response = await axios.post(`/api/dev/login/${user._id}`);
            localStorage.setItem('token', response.data.token);
            const recent = [user._id, ...readRecent().filter(id => id !== user._id)].slice(0, PAGE_SIZE);
            localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
            // Full reload so no page keeps the previous user's data
            if (REDIRECT_PATHS.includes(window.location.pathname)) {
                window.location.assign('/profile');
            } else {
                window.location.reload();
            }
        } catch (err) {
            setError(err.response?.data?.error || 'Could not switch user.');
        }
    };

    const handleEmailSubmit = (e) => {
        e.preventDefault();
        const user = users.find(u => u.email?.toLowerCase() === email.trim().toLowerCase());
        if (user) {
            switchTo(user);
        } else {
            setError('No user with that email.');
        }
    };

    if (!open) {
        return <button type="button" className="us-toggle" onClick={() => setOpen(true)}>DEV</button>;
    }

    const recentIds = readRecent();
    const rank = (user) => {
        const index = recentIds.indexOf(user._id);
        return index === -1 ? recentIds.length : index;
    };
    const term = search.trim().toLowerCase();
    const matches = users
        .filter(u => role === 'all' || u.role === role)
        .filter(u => [u.email, u.userName, u.role].some(v => v?.toLowerCase().includes(term)))
        .sort((a, b) => rank(a) - rank(b));
    const visible = showAll ? matches : matches.slice(0, PAGE_SIZE);
    const filtering = term || role !== 'all';

    return (
        <aside className="us-panel" aria-label="User switcher">
            <div className="us-header">
                <span>USER SWITCHER</span>
                <button type="button" className="us-close" aria-label="Close" onClick={() => setOpen(false)}>✕</button>
            </div>
            <div className="us-content">
                <div className="us-chips">
                    {[['users', 'Users'], ['email', 'Email']].map(([value, label]) => (
                        <button type="button" key={value} aria-pressed={mode === value} className="us-chip"
                            onClick={() => { setMode(value); setError(''); }}>{label}</button>
                    ))}
                </div>
                {error && <p className="us-error" role="alert">{error}</p>}

                {mode === 'email' ? (
                    <form onSubmit={handleEmailSubmit}>
                        <input className="us-input" type="email" aria-label="Email" placeholder="Enter a user's email…"
                            value={email} onChange={e => setEmail(e.target.value)} required />
                        <button type="submit" className="us-more">Switch to this user</button>
                    </form>
                ) : (
                    <>
                        <input className="us-input" type="text" aria-label="Search users" placeholder="Search name, email, role…"
                            value={search} onChange={e => setSearch(e.target.value)} />
                        <div className="us-chips">
                            {ROLES.map(value => (
                                <button type="button" key={value} aria-pressed={role === value} className="us-chip us-role"
                                    onClick={() => setRole(value)}>{value}</button>
                            ))}
                        </div>
                        <div className="us-label">{filtering ? 'RESULTS' : showAll ? 'ALL USERS' : 'RECENT'}</div>
                        <div className="us-list">
                            {visible.map(user => (
                                <button type="button" key={user._id} aria-current={user._id === currentUserId}
                                    className="us-user" onClick={() => switchTo(user)}>
                                    <strong>{user.email}</strong>
                                    <span>{user.userName || 'No profile'} · {user.role} · {user.posts} {user.posts === 1 ? 'post' : 'posts'}</span>
                                </button>
                            ))}
                            {visible.length === 0 && !error && <p className="us-empty">No users found</p>}
                        </div>
                        {matches.length > PAGE_SIZE && (
                            <button type="button" className="us-more" onClick={() => setShowAll(!showAll)}>
                                {showAll ? 'Show fewer' : `Show all ${matches.length} users`}
                            </button>
                        )}
                    </>
                )}
            </div>
        </aside>
    );
}
