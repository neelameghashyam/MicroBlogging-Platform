import Button from '../ui/Button';
import ErrorState from '../ui/ErrorState';
import LoadingSkeleton from '../ui/LoadingSkeleton';
import PostCard from './PostCard';
import styles from './PostList.module.css';

// Takes everything usePosts returns
export default function PostList({ posts, status, reload, actions, empty, hasMore, loadMore, loadingMore, standalone }) {
    if (status === 'loading') return <LoadingSkeleton />;
    if (status === 'error') return <ErrorState title="Couldn't load posts" message="Check your connection and try again." onRetry={reload} />;
    if (posts.length === 0) return empty;

    return (
        <div className={styles.list}>
            {posts.map(post => <PostCard key={post._id} post={post} actions={actions} standalone={standalone} />)}
            {hasMore && <Button variant="secondary" loading={loadingMore} onClick={loadMore}>Show more posts</Button>}
        </div>
    );
}
