import { Bookmark } from 'lucide-react';
import usePosts from '../hooks/usePosts';
import PostList from '../components/posts/PostList';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import { fetchSavedPosts } from '../utils/api';

export default function SavedPosts() {
    return (
        <>
            <PageHeader title="Saved Posts" description="Only you can see what you save." />
            <PostList {...usePosts(fetchSavedPosts, { savedOnly: true })} empty={
                <EmptyState icon={Bookmark} title="Nothing saved yet" action={<Button to="/allPosts">Explore posts</Button>}>
                    Press the bookmark on a post to keep it here.
                </EmptyState>
            } />
        </>
    );
}
