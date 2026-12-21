import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { toast } from 'react-toastify';
import { usePeople } from '../context/PeopleContext';
import usePosts from '../hooks/usePosts';
import PostComposer from '../components/posts/PostComposer';
import PostList from '../components/posts/PostList';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import LoadingSkeleton from '../components/ui/LoadingSkeleton';
import PageHeader from '../components/ui/PageHeader';
import { fetchPostsByUsers } from '../utils/api';
import { newestFirst } from '../utils/format';

function Feed({ following }) {
    // A string, so posts are only fetched again when the people followed really change
    const ids = following.join(',');
    const load = useCallback(async () => (await fetchPostsByUsers(ids ? ids.split(',') : [])).sort(newestFirst), [ids]);
    const feed = usePosts(load);

    return (
        <PostList {...feed} empty={
            <EmptyState icon={Users} title="Your feed is empty" action={<Button to="/allProfiles">Discover people</Button>}>
                {ids ? "The people you follow haven't posted yet." : 'Follow people to see their posts here.'}
            </EmptyState>
        } />
    );
}

export default function MyFeed() {
    const { me, status, reload } = usePeople();

    const handlePublished = () => toast.success(<>Post published. <Link to="/dashboard"><u>View it on your dashboard</u></Link></>);

    return (
        <>
            <PageHeader title="My Feed" description="The latest from people you follow." />
            <PostComposer onPublished={handlePublished} />
            {status === 'loading' && <LoadingSkeleton />}
            {status === 'error' && <ErrorState title="Couldn't load your feed" message="Check your connection and try again." onRetry={reload} />}
            {status === 'ready' && <Feed following={me?.following || []} />}
        </>
    );
}
