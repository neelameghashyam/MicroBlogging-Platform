import { useCallback, useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { UserRound } from 'lucide-react';
import { usePeople } from '../context/PeopleContext';
import usePosts from '../hooks/usePosts';
import FollowButton from '../components/people/FollowButton';
import ProfileHeader from '../components/people/ProfileHeader';
import PostList from '../components/posts/PostList';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import LoadingSkeleton from '../components/ui/LoadingSkeleton';
import { fetchProfile, fetchUserPosts, isMissing } from '../utils/api';
import { plural } from '../utils/format';
import styles from './Person.module.css';

function PersonPosts({ id, name }) {
    const load = useCallback((skip) => fetchUserPosts(skip, id), [id]);
    return <PostList {...usePosts(load)} empty={<EmptyState title="No posts yet">{name} hasn't posted anything.</EmptyState>} />;
}

function PersonProfile({ id }) {
    const { followerCount } = usePeople();
    const [person, setPerson] = useState(null);
    const [status, setStatus] = useState('loading');

    const load = useCallback(async () => {
        setStatus('loading');
        try {
            setPerson(await fetchProfile(id));
            setStatus('ready');
        } catch (err) {
            if (!isMissing(err)) console.error('Error loading profile:', err);
            setStatus(isMissing(err) ? 'missing' : 'error');
        }
    }, [id]);

    useEffect(() => {
        load();
    }, [load]);

    if (status === 'loading') return <LoadingSkeleton />;
    if (status === 'error') return <ErrorState title="Couldn't load this profile" message="Check your connection and try again." onRetry={load} />;
    if (status === 'missing') {
        return (
            <EmptyState icon={UserRound} title="Profile not found" action={<Button to="/allProfiles">Discover people</Button>}>
                This person hasn't set up a profile, or their account was removed.
            </EmptyState>
        );
    }

    return (
        <>
            <ProfileHeader profile={person} action={<FollowButton userId={id} name={person.userName} />}>
                <p className={styles.counts}>{plural(followerCount(person), 'follower')} · {person.following?.length || 0} following</p>
            </ProfileHeader>
            <h2 className={styles.heading}>Posts</h2>
            <PersonPosts id={id} name={person.userName} />
        </>
    );
}

// Someone else's profile. Your own lives on /profile.
export default function Person() {
    const { id } = useParams();
    const { userId } = usePeople();
    if (id === userId) return <Navigate to="/profile" replace />;
    // The key starts the page over when going from one person to the next
    return <PersonProfile key={id} id={id} />;
}
