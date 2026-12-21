import { useState } from 'react';
import Button from '../ui/Button';
import ErrorState from '../ui/ErrorState';
import LoadingSkeleton from '../ui/LoadingSkeleton';
import PostCard from './PostCard';
import styles from './PostList.module.css';

const BATCH = 10;

// The API has no paging, so posts are shown in batches here
export default function PostList({ posts, status, reload, actions, empty }) {
    const [visible, setVisible] = useState(BATCH);

    if (status === 'loading') return <LoadingSkeleton />;
    if (status === 'error') return <ErrorState title="Couldn't load posts" message="Check your connection and try again." onRetry={reload} />;
    if (posts.length === 0) return empty;

    return (
        <div className={styles.list}>
            {posts.slice(0, visible).map(post => <PostCard key={post._id} post={post} actions={actions} />)}
            {posts.length > visible && <Button variant="secondary" onClick={() => setVisible(visible + BATCH)}>Show more posts</Button>}
        </div>
    );
}
