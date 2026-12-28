import { useContext, useRef } from 'react';
import { toast } from 'react-toastify';
import AuthContext from '../context/AuthContext';
import { api, getErrorMessage, getFieldErrors } from '../utils/api';
import usePagedList from './usePagedList';

// Loads posts page by page (see usePagedList) and provides every action a post card needs.
// savedOnly: the list only holds saved posts, so a post leaves it when it is unsaved.
export default function usePosts(load, { savedOnly = false } = {}) {
    const { state } = useContext(AuthContext);
    const userId = state.user._id;
    const { items: posts, setItems: setPosts, ...list } = usePagedList(load);
    const liking = useRef(new Set());
    const saving = useRef(new Set());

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

    const toggleSave = async (post) => {
        if (saving.current.has(post._id)) return;
        saving.current.add(post._id);
        const { saved } = post;
        const url = `/api/post/save/${post._id}`;
        updatePost(post._id, () => ({ saved: !saved }));
        try {
            await (saved ? api.delete(url) : api.put(url));
            if (saved && savedOnly) setPosts(list => list.filter(p => p._id !== post._id));
        } catch (err) {
            updatePost(post._id, () => ({ saved }));
            toast.error(getErrorMessage(err, 'Could not update your saved posts.'));
        } finally {
            saving.current.delete(post._id);
        }
    };

    const addComment = async (post, body) => {
        try {
            // The API answers with the updated post, including the new comment
            const response = await api.put(`/api/post/comments/${post._id}`, { body });
            updatePost(post._id, () => ({ comments: response.data.comments }));
            return true;
        } catch (err) {
            toast.error(getErrorMessage(err, 'Could not add your comment.'));
            return false;
        }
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

    return { posts, ...list, actions: { toggleLike, toggleSave, addComment, deleteComment, editPost, deletePost } };
}
