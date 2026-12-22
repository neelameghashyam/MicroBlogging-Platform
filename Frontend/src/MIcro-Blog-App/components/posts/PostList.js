import { useState } from 'react';
import Button from '../ui/Button';
import ErrorState from '../ui/ErrorState';
import LoadingSkeleton from '../ui/LoadingSkeleton';
import PostCard from './PostCard';
import styles from './PostList.module.css';

const BATCH = 10;

// Lists that come in pages from the API pass hasMore/loadMore.
// Lists loaded in one go are still shown in batches of 10.
export default function PostList({ posts, status, reload, actions, empty, hasMore, loadMore, loadingMore }) {
    const [visible, setVisible] = useState(BATCH);

    if (status === 'loading') return <LoadingSkeleton />;
    if (status === 'error') return <ErrorState title="Couldn't load posts" message="Check your connection and try again." onRetry={reload} />;
    if (posts.length === 0) return empty;

    const shown = loadMore ? posts : posts.slice(0, visible);
    const more = loadMore ? hasMore : posts.length > visible;
    const showMore = loadMore || (() => setVisible(visible + BATCH));

    return (
        <div className={styles.list}>
            {shown.map(post => <PostCard key={post._id} post={post} actions={actions} />)}
            {more && <Button variant="secondary" loading={loadingMore} onClick={showMore}>Show more posts</Button>}
        </div>
    );
}
