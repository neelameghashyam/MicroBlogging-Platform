import { useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { SearchX, Trash2 } from 'lucide-react';
import AuthContext from '../context/AuthContext';
import { usePeople } from '../context/PeopleContext';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import LoadingSkeleton from '../components/ui/LoadingSkeleton';
import PageHeader from '../components/ui/PageHeader';
import SearchInput from '../components/ui/SearchInput';
import UserAvatar from '../components/ui/UserAvatar';
import { api, getErrorMessage } from '../utils/api';
import { plural } from '../utils/format';
import styles from './ListUsers.module.css';

const ROLES = ['admin', 'moderator', 'user'];
const ROLE_TONES = { admin: 'primary', moderator: 'info' };

export default function ListUsers() {
    const { state } = useContext(AuthContext);
    const { profileOf, reload: reloadPeople } = usePeople();
    const [users, setUsers] = useState([]);
    const [status, setStatus] = useState('loading');
    const [search, setSearch] = useState('');
    const [action, setAction] = useState(null); // { type: 'role' | 'remove', user, role }
    const [busy, setBusy] = useState(false);
    const isAdmin = state.user.role === 'admin';

    const loadUsers = useCallback(async () => {
        setStatus('loading');
        try {
            setUsers((await api.get('/api/user/list')).data);
            setStatus('ready');
        } catch (err) {
            console.error('Error fetching users:', err);
            setStatus('error');
        }
    }, []);

    useEffect(() => {
        loadUsers();
    }, [loadUsers]);

    const handleConfirm = async () => {
        const { type, user, role } = action;
        setBusy(true);
        try {
            if (type === 'role') {
                const response = await api.put(`/api/user/role/${user._id}`, { role });
                setUsers(list => list.map(u => (u._id === user._id ? response.data : u)));
                toast.success(`${user.email} is now ${role}.`);
            } else {
                await api.delete(`/api/user/deleteUser/${user._id}`);
                setUsers(list => list.filter(u => u._id !== user._id));
                toast.success(`${user.email} was removed.`);
                reloadPeople();
            }
        } catch (err) {
            toast.error(getErrorMessage(err, 'Could not save the change.'));
        }
        setBusy(false);
        setAction(null);
    };

    const term = search.trim().toLowerCase();
    const results = users.filter(u => [u.email, u.role, profileOf(u._id)?.userName].some(text => text?.toLowerCase().includes(term)));

    return (
        <>
            <PageHeader title="User Management"
                description={isAdmin ? 'Change roles and remove accounts.' : 'View accounts and roles. Only admins can make changes.'} />
            <SearchInput label="Search by name, email or role" value={search} onChange={setSearch} />
            {status === 'loading' && <LoadingSkeleton lines={1} />}
            {status === 'error' && <ErrorState title="Couldn't load users" message="Check your connection and try again." onRetry={loadUsers} />}
            {status === 'ready' && results.length === 0 && <EmptyState icon={SearchX} title="No users found">Try a different name or email.</EmptyState>}
            {status === 'ready' && results.length > 0 && (
                <>
                    <p className={styles.count}>{plural(results.length, 'user')}</p>
                    <table className={styles.table}>
                        <thead>
                            <tr><th scope="col">User</th><th scope="col">Role</th>{isAdmin && <th scope="col"><span className="sr-only">Actions</span></th>}</tr>
                        </thead>
                        <tbody>
                            {results.map(user => {
                                const profile = profileOf(user._id);
                                const isSelf = user._id === state.user._id;
                                return (
                                    <tr key={user._id}>
                                        <td>
                                            <div className={styles.user}>
                                                <UserAvatar name={profile?.userName || user.email} file={profile?.file} size={36} />
                                                <div>
                                                    <strong>{profile?.userName || 'No profile yet'}{isSelf && ' (you)'}</strong>
                                                    <span>{user.email}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className={styles.role}>
                                            {isAdmin && !isSelf ? (
                                                <select aria-label={`Role for ${user.email}`} value={user.role}
                                                    onChange={e => setAction({ type: 'role', user, role: e.target.value })}>
                                                    {ROLES.map(role => <option key={role} value={role}>{role}</option>)}
                                                </select>
                                            ) : <Badge tone={ROLE_TONES[user.role]}>{user.role}</Badge>}
                                        </td>
                                        {isAdmin && (
                                            <td className={styles.actions}>
                                                {!isSelf && (
                                                    <Button variant="ghost" size="sm" icon={Trash2} aria-label={`Remove ${user.email}`}
                                                        onClick={() => setAction({ type: 'remove', user })}>Remove</Button>
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </>
            )}
            {action?.type === 'role' && (
                <ConfirmDialog title="Change role?" confirmLabel="Change role" variant="primary" busy={busy} onConfirm={handleConfirm} onCancel={() => setAction(null)}>
                    {action.user.email} will change from {action.user.role} to {action.role}. It takes effect the next time they log in.
                </ConfirmDialog>
            )}
            {action?.type === 'remove' && (
                <ConfirmDialog title="Remove this account?" confirmLabel="Remove account" busy={busy} onConfirm={handleConfirm} onCancel={() => setAction(null)}>
                    {action.user.email} will no longer be able to log in. This can't be undone. Their profile, posts and comments will stay visible.
                </ConfirmDialog>
            )}
        </>
    );
}
