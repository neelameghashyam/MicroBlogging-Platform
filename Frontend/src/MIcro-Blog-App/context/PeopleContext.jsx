import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import AuthContext from './AuthContext';
import { api, fetchNames, getErrorMessage } from '../utils/api';

const PeopleContext = createContext();

export const usePeople = () => useContext(PeopleContext);

// Name and picture for a user id. Posts and comments only hold ids, so names are looked up
// when they are shown, all ids on the screen together in one request.
export const usePerson = (id) => {
    const { me, names, requestName, userId } = usePeople();
    useEffect(() => {
        if (id !== userId) requestName(id);
    }, [id, userId, requestName]);
    if (id === userId) return { name: me?.userName || 'You', file: me?.file };
    const known = names[id];
    // undefined: still loading. null: this user has no profile.
    if (known === undefined) return { name: '…', file: undefined };
    return { name: known?.userName || 'Unknown member', file: known?.file };
};

const withId = (list = [], id) => (list.includes(id) ? list : [...list, id]);
const withoutId = (list = [], id) => list.filter(item => item !== id);

const LOOKUP_SIZE = 100; // the most ids the API accepts at once

export function PeopleProvider({ children }) {
    const { state } = useContext(AuthContext);
    const userId = state.user._id;
    const [me, setMe] = useState(null);
    const [status, setStatus] = useState('loading');
    const [pending, setPending] = useState([]);
    const [names, setNames] = useState({});
    const inFlight = useRef(new Set());
    const asked = useRef(new Set());
    const queue = useRef([]);

    // Loads the logged-in user's own profile
    const reload = useCallback(async () => {
        try {
            const own = await api.get(`/api/profile/get/${userId}`).catch(err => {
                if (err.response?.status === 404) return { data: null };
                throw err;
            });
            setMe(own.data);
            setStatus('ready');
        } catch (err) {
            console.error('Error loading profile:', err);
            setStatus(current => (current === 'ready' ? current : 'error'));
        }
    }, [userId]);

    useEffect(() => {
        reload();
    }, [reload]);

    const requestName = useCallback((id) => {
        if (!id || asked.current.has(id)) return;
        asked.current.add(id);
        queue.current.push(id);
        if (queue.current.length > 1) return; // already scheduled
        setTimeout(() => {
            const ids = queue.current;
            queue.current = [];
            for (let i = 0; i < ids.length; i += LOOKUP_SIZE) {
                const batch = ids.slice(i, i + LOOKUP_SIZE);
                fetchNames(batch).then(found => {
                    const byId = Object.fromEntries(batch.map(key => [key, null]));
                    found.forEach(person => { byId[person.user] = person; });
                    setNames(current => ({ ...current, ...byId }));
                }).catch(err => {
                    console.error('Error loading names:', err);
                    // Ask again the next time one of them is shown
                    batch.forEach(key => asked.current.delete(key));
                });
            }
        }, 0);
    }, []);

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
        } catch (err) {
            toast.error(getErrorMessage(err, 'Could not update who you follow.'));
            reload();
        } finally {
            inFlight.current.delete(id);
            setPending(list => withoutId(list, id));
        }
    }, [me, reload]);

    const value = useMemo(() => ({
        userId,
        me,
        setMe,
        status,
        reload,
        names,
        requestName,
        toggleFollow,
        isPending: (id) => pending.includes(id),
        isFollowing: (id) => Boolean(me?.following?.includes(id)),
        // Counts your own follow as it is now, not as it was when the person was loaded
        followerCount: (person) => withoutId(person.followers, userId).length + (me?.following?.includes(person.user) ? 1 : 0),
    }), [userId, me, status, pending, names, reload, requestName, toggleFollow]);

    return <PeopleContext.Provider value={value}>{children}</PeopleContext.Provider>;
}
