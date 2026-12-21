import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import AuthContext from './AuthContext';
import { api, getErrorMessage } from '../utils/api';

const PeopleContext = createContext();

export const usePeople = () => useContext(PeopleContext);

const withId = (list = [], id) => (list.includes(id) ? list : [...list, id]);
const withoutId = (list = [], id) => list.filter(item => item !== id);

// Loads every profile once. Posts and comments only hold user ids, so names come from here.
export function PeopleProvider({ children }) {
    const { state } = useContext(AuthContext);
    const userId = state.user._id;
    const [me, setMe] = useState(null);
    const [others, setOthers] = useState([]);
    const [status, setStatus] = useState('loading');
    const [pending, setPending] = useState([]);
    const inFlight = useRef(new Set());

    const reload = useCallback(async () => {
        try {
            const [profiles, own] = await Promise.all([
                api.get('/api/profiles'),
                api.get(`/api/profile/get/${userId}`).catch(err => {
                    if (err.response?.status === 404) return { data: null };
                    throw err;
                }),
            ]);
            setOthers(profiles.data);
            setMe(own.data);
            setStatus('ready');
        } catch (err) {
            console.error('Error loading profiles:', err);
            setStatus(current => (current === 'ready' ? current : 'error'));
        }
    }, [userId]);

    useEffect(() => {
        reload();
    }, [reload]);

    const toggleFollow = useCallback(async (id) => {
        if (inFlight.current.has(id)) return;
        if (!me) {
            toast.info('Set up your profile before following people.');
            return;
        }
        const following = me.following?.includes(id);
        const change = following ? withoutId : withId;
        inFlight.current.add(id);
        setPending(list => [...list, id]);
        try {
            await api.put(`/api/profile/${following ? 'unfollow' : 'follow'}/${id}`);
            setMe(current => ({ ...current, following: change(current.following, id) }));
            setOthers(list => list.map(p => (p.user === id ? { ...p, followers: change(p.followers, userId) } : p)));
        } catch (err) {
            toast.error(getErrorMessage(err, 'Could not update who you follow.'));
            reload();
        } finally {
            inFlight.current.delete(id);
            setPending(list => withoutId(list, id));
        }
    }, [me, userId, reload]);

    const value = useMemo(() => {
        const byId = new Map(others.map(p => [p.user, p]));
        if (me) byId.set(me.user, me);
        return {
            me,
            setMe,
            others,
            status,
            reload,
            toggleFollow,
            isPending: (id) => pending.includes(id),
            isFollowing: (id) => Boolean(me?.following?.includes(id)),
            profileOf: (id) => byId.get(id),
            nameOf: (id) => byId.get(id)?.userName || (id === userId ? 'You' : 'Unknown member'),
        };
    }, [me, others, status, pending, reload, toggleFollow, userId]);

    return <PeopleContext.Provider value={value}>{children}</PeopleContext.Provider>;
}
