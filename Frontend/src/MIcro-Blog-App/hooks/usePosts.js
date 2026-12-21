import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import AuthContext from '../context/AuthContext';
import { api, fetchUserPosts, getErrorMessage, getFieldErrors } from '../utils/api';

// Loads posts with "load" and provides every action a post card needs.
// Wrap "load" in useCallback: posts are fetched again when it changes.
export default function usePosts(load) {
    const { state } = useContext(AuthContext);
    const userId = state.user._id;
    const [posts, setPosts] = useState([]);
    const [status, setStatus] = useState('loading');
    const latestRequest = useRef(0);
    const liking = useRef(new Set());

    const reload = useCallback(async () => {
        const request = ++latestRequest.current;
        setStatus(current => (current === 'ready' ? current : 'loading'));
        try {
            const data = await load();
            if (request !== latestRequest.current) return;
            setPosts(data);
            setStatus('ready');
        } catch (err) {
            console.error('Error fetching posts:', err);
            if (request === latestRequest.current) setStatus('error');
        }
    }, [load]);

    useEffect(() => {
        reload();
    }, [reload]);

    const updatePost = (id, change) => setPosts(list => list.map(p => (p._id === id ? { ...p, ...change(p) } : p)));

    const toggleLike = async (post) => {
        if (liking.current.has(post._id)) return;
        liking.current.add(post._id);
        const flip = ({ likes }) => ({ likes: likes.includes(userId) ? likes.filter(id => id !== userId) : [...likes, userId] });
        updatePost(post._id, flip);
        try {
            await api.put(`/api/post/like/${post._id}`);
        } catch (err) {
            updatePost(post._id, flip);
            toast.error(getErrorMessage(err, 'Could not update your like.'));
        } finally {
            liking.current.delete(post._id);
        }
    };

    const addComment = async (post, body) => {
        try {
            await api.put(`/api/post/comments/${post._id}`, { body });
        } catch (err) {
            toast.error(getErrorMessage(err, 'Could not add your comment.'));
            return false;
        }
        try {
            // The API doesn't return the new comment, so read it back from the author's posts
            const fresh = (await fetchUserPosts(post.user)).find(p => p._id === post._id);
            if (fresh) updatePost(post._id, () => fresh);
        } catch (err) {
            console.error('Error refreshing comments:', err);
            toast.info('Comment added. Refresh the page to see it.');
        }
        return true;
    };

    const deleteComment = async (post, commentId) => {
        try {
            await api.put(`/api/post/remove-comment/${commentId}`, { postId: post._id });
            updatePost(post._id, p => ({ comments: p.comments.filter(c => c._id !== commentId) }));
            return true;
        } catch (err) {
            toast.error(getErrorMessage(err, 'Could not delete the comment.'));
            return false;
        }
    };

    const editPost = async (post, { title, body, keywords }) => {
        try {
            const response = await api.put(`/api/post/edit/${post._id}`, { title, body, keywords });
            updatePost(post._id, () => response.data);
            toast.success('Post updated.');
            return { ok: true };
        } catch (err) {
            return { ok: false, message: getErrorMessage(err, 'Could not save your changes.'), fields: getFieldErrors(err) };
        }
    };

    const deletePost = async (post) => {
        try {
            await api.delete(`/api/post/delete/${post._id}`);
            setPosts(list => list.filter(p => p._id !== post._id));
            toast.success('Post deleted.');
            return true;
        } catch (err) {
            toast.error(getErrorMessage(err, 'Could not delete the post.'));
            return false;
        }
    };

    return { posts, status, reload, actions: { toggleLike, addComment, deleteComment, editPost, deletePost } };
}
