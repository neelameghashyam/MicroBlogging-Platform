import { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Pencil, SquarePen, Trash2 } from 'lucide-react';
import AuthContext from '../context/AuthContext';
import usePosts from '../hooks/usePosts';
import DeletePostDialog from '../components/posts/DeletePostDialog';
import PostForm from '../components/posts/PostForm';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import LoadingSkeleton from '../components/ui/LoadingSkeleton';
import PageHeader from '../components/ui/PageHeader';
import { fetchPostStats, fetchUserPosts } from '../utils/api';
import { fullDate, parseKeywords, plural, timeAgo } from '../utils/format';
import styles from './Dashboard.module.css';

function PostRow({ post, actions }) {
    const [editing, setEditing] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const handleEdit = async (values) => {
        const result = await actions.editPost(post, values);
        if (result.ok) setEditing(false);
        return result;
    };

    if (editing) {
        return (
            <li className={styles.row}>
                <PostForm initial={post} submitLabel="Save changes" autoFocus onSubmit={handleEdit} onCancel={() => setEditing(false)} />
            </li>
        );
    }

    return (
        <li className={styles.row}>
            <div className={styles.heading}>
                <h2><Link to={`/post/${post._id}`}>{post.title}</Link></h2>
                <div className={styles.buttons}>
                    <Button variant="ghost" size="sm" icon={Pencil} aria-label={`Edit “${post.title}”`} onClick={() => setEditing(true)}>Edit</Button>
                    <Button variant="ghost" size="sm" icon={Trash2} aria-label={`Delete “${post.title}”`} onClick={() => setDeleting(true)}>Delete</Button>
                </div>
            </div>
            <p className={styles.preview}>{post.body}</p>
            <div className={styles.meta}>
                <time dateTime={post.createdAt} title={fullDate(post.createdAt)}>{timeAgo(post.createdAt)}</time>
                <span><Heart size={14} aria-hidden="true" />{plural(post.likes.length, 'like')}</span>
                <span><MessageCircle size={14} aria-hidden="true" />{plural(post.comments.length, 'comment')}</span>
                {parseKeywords(post.keywords).map(keyword => <Badge key={keyword}>#{keyword}</Badge>)}
            </div>
            {deleting && <DeletePostDialog post={post} onDelete={actions.deletePost} onClose={() => setDeleting(false)} />}
        </li>
    );
}

export default function Dashboard() {
    const { state } = useContext(AuthContext);
    const userId = state.user._id;
    const load = useCallback((skip) => fetchUserPosts(skip, userId), [userId]);
    const { posts, status, reload, hasMore, loadMore, loadingMore, actions } = usePosts(load);
    const [stats, setStats] = useState(null);

    // The totals cover every post, not just the ones loaded so far. Fetched again after a delete.
    useEffect(() => {
        if (status === 'ready') fetchPostStats().then(setStats).catch(err => console.error('Error loading totals:', err));
    }, [status, posts.length]);

    return (
        <>
            <PageHeader title="Dashboard" description="Manage everything you've published."
                action={<Button to="/post-creation" icon={SquarePen}>New post</Button>} />
            {status === 'loading' && <LoadingSkeleton lines={2} />}
            {status === 'error' && <ErrorState title="Couldn't load your posts" message="Check your connection and try again." onRetry={reload} />}
            {status === 'ready' && posts.length === 0 && (
                <EmptyState title="You haven't posted yet" action={<Button to="/post-creation">Create your first post</Button>}>
                    Your posts will appear here so you can edit or delete them.
                </EmptyState>
            )}
            {status === 'ready' && posts.length > 0 && (
                <>
                    {stats && (
                        <p className={styles.summary}>
                            {plural(stats.posts, 'post')} with {plural(stats.likes, 'like')} and {plural(stats.comments, 'comment')}
                        </p>
                    )}
                    <ul className={styles.list}>
                        {posts.map(post => <PostRow key={post._id} post={post} actions={actions} />)}
                    </ul>
                    {hasMore && <p className="load-more"><Button variant="secondary" loading={loadingMore} onClick={loadMore}>Show more posts</Button></p>}
                </>
            )}
        </>
    );
}
