import { useCallback, useContext, useState } from 'react';
import { toast } from 'react-toastify';
import { UserRound } from 'lucide-react';
import AuthContext from '../context/AuthContext';
import { usePeople } from '../context/PeopleContext';
import usePosts from '../hooks/usePosts';
import PeopleList from '../components/people/PeopleList';
import ProfileForm from '../components/people/ProfileForm';
import ProfileHeader from '../components/people/ProfileHeader';
import PostList from '../components/posts/PostList';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import LoadingSkeleton from '../components/ui/LoadingSkeleton';
import PageHeader from '../components/ui/PageHeader';
import Tabs from '../components/ui/Tabs';
import { api, fetchUserPosts, getErrorMessage, getFieldErrors } from '../utils/api';
import { newestFirst } from '../utils/format';

function MyPosts() {
    const { state } = useContext(AuthContext);
    const userId = state.user._id;
    const load = useCallback(async () => (await fetchUserPosts(userId)).sort(newestFirst), [userId]);

    return (
        <PostList {...usePosts(load)} empty={
            <EmptyState title="No posts yet" action={<Button to="/post-creation">Create a post</Button>}>What you share will show up here.</EmptyState>
        } />
    );
}

export default function Profile() {
    const { me, setMe, others, status, reload } = usePeople();
    const [editing, setEditing] = useState(false);
    const [tab, setTab] = useState('posts');

    const handleUpdate = async (formData) => {
        try {
            const response = await api.put(`/api/profile/edit/${me._id}`, formData);
            setMe(response.data);
            setEditing(false);
            toast.success('Profile updated.');
            return { ok: true };
        } catch (err) {
            return { ok: false, message: getErrorMessage(err, 'Could not save your profile.'), fields: getFieldErrors(err) };
        }
    };

    if (status === 'loading') return <LoadingSkeleton />;
    if (status === 'error') return <ErrorState title="Couldn't load your profile" message="Check your connection and try again." onRetry={reload} />;
    if (!me) {
        return (
            <EmptyState icon={UserRound} title="Set up your profile" action={<Button to="/profile-creation">Create profile</Button>}>
                Add your name and a short bio so people can find and follow you.
            </EmptyState>
        );
    }
    if (editing) {
        return (
            <>
                <PageHeader title="Edit profile" description="This is how other people see you." />
                <ProfileForm initial={me} submitLabel="Save changes" onSubmit={handleUpdate} onCancel={() => setEditing(false)} />
            </>
        );
    }

    const { followers = [], following = [] } = me;
    return (
        <>
            <ProfileHeader profile={me} onEdit={() => setEditing(true)} />
            <Tabs label="Profile sections" value={tab} onChange={setTab} options={[
                { value: 'posts', label: 'Posts' },
                { value: 'followers', label: `Followers ${followers.length}` },
                { value: 'following', label: `Following ${following.length}` },
            ]} />
            {tab === 'posts' && <MyPosts />}
            {tab === 'followers' && <PeopleList people={others.filter(p => followers.includes(p.user))} emptyTitle="No followers yet" />}
            {tab === 'following' && (
                <PeopleList people={others.filter(p => following.includes(p.user))} emptyTitle="You aren't following anyone yet"
                    emptyAction={<Button to="/allProfiles">Discover people</Button>} />
            )}
        </>
    );
}
