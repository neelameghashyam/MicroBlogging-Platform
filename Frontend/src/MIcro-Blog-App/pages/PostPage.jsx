import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileX } from 'lucide-react';
import usePageTitle from '../hooks/usePageTitle';
import usePosts from '../hooks/usePosts';
import PostList from '../components/posts/PostList';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import { fetchPost, isMissing } from '../utils/api';
import styles from './PostPage.module.css';

// A list of one: the same card and actions as everywhere else. Empty when the post is gone.
function SinglePost({ id }) {
    const load = useCallback(async () => {
        try {
            return [await fetchPost(id)];
        } catch (err) {
            if (isMissing(err)) return [];
            throw err;
        }
    }, [id]);

    const list = usePosts(load);
    usePageTitle(list.posts?.[0]?.title || 'Post');

    return (
        <PostList {...list} standalone empty={
            <EmptyState icon={FileX} title="Post not found" action={<Button to="/allPosts">Explore posts</Button>}>
                It may have been deleted, or the link isn't complete.
            </EmptyState>
        } />
    );
}

export default function PostPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    // React Router counts pages in history.state.idx: 0 means the link was opened directly
    const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/allPosts'));

    return (
        <>
            <h1 className="sr-only">Post</h1>
            <Button variant="ghost" size="sm" icon={ArrowLeft} className={styles.back} onClick={goBack}>Back</Button>
            <SinglePost key={id} id={id} />
        </>
    );
}
