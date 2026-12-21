import { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ellipsis, Heart, MessageCircle, Pencil, Trash2 } from 'lucide-react';
import AuthContext from '../../context/AuthContext';
import { usePeople } from '../../context/PeopleContext';
import { fullDate, parseKeywords, plural, timeAgo } from '../../utils/format';
import Menu from '../ui/Menu';
import UserAvatar from '../ui/UserAvatar';
import CommentSection from './CommentSection';
import DeletePostDialog from './DeletePostDialog';
import PostForm from './PostForm';
import PostMedia from './PostMedia';
import styles from './PostCard.module.css';

// actions come from usePosts
export default function PostCard({ post, actions }) {
    const { state } = useContext(AuthContext);
    const { profileOf, nameOf } = usePeople();
    const [showComments, setShowComments] = useState(false);
    const [editing, setEditing] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const { _id: userId, role } = state.user;
    const canModerate = role === 'admin' || role === 'moderator';
    const canManage = canModerate || post.user === userId;
    const liked = post.likes.includes(userId);
    const author = nameOf(post.user);
    const keywords = parseKeywords(post.keywords);

    const handleEdit = async (values) => {
        const result = await actions.editPost(post, values);
        if (result.ok) setEditing(false);
        return result;
    };

    return (
        <article className={styles.card}>
            <div className={styles.main}>
                <header className={styles.header}>
                    <UserAvatar name={author} file={profileOf(post.user)?.file} />
                    <div className={styles.byline}>
                        <strong>{author}</strong>
                        <time dateTime={post.createdAt} title={fullDate(post.createdAt)}>{timeAgo(post.createdAt)}</time>
                    </div>
                    {canManage && !editing && (
                        <Menu label={`Options for “${post.title}”`} icon={Ellipsis}>
                            <button type="button" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden="true" />Edit post</button>
                            <button type="button" data-danger onClick={() => setDeleting(true)}><Trash2 size={16} aria-hidden="true" />Delete post</button>
                        </Menu>
                    )}
                </header>

                {editing ? (
                    <PostForm initial={post} submitLabel="Save changes" autoFocus onSubmit={handleEdit} onCancel={() => setEditing(false)} />
                ) : (
                    <>
                        <h2 className={styles.title}>{post.title}</h2>
                        <p className={styles.body}>{post.body}</p>
                        {post.file && <PostMedia post={post} />}
                        {keywords.length > 0 && (
                            <ul className={styles.keywords} aria-label="Keywords">
                                {keywords.map(keyword => (
                                    <li key={keyword}><Link to={`/allPosts?topic=${encodeURIComponent(keyword)}`}>#{keyword}</Link></li>
                                ))}
                            </ul>
                        )}
                        <div className={styles.actions}>
                            <button type="button" className={liked ? styles.liked : undefined} aria-pressed={liked}
                                aria-label={`Like, ${plural(post.likes.length, 'like')}`} onClick={() => actions.toggleLike(post)}>
                                <Heart size={18} aria-hidden="true" />{post.likes.length}
                            </button>
                            <button type="button" aria-expanded={showComments} aria-label={plural(post.comments.length, 'comment')}
                                onClick={() => setShowComments(!showComments)}>
                                <MessageCircle size={18} aria-hidden="true" />{post.comments.length}
                            </button>
                        </div>
                    </>
                )}
            </div>

            {showComments && !editing && (
                <CommentSection post={post} canModerate={canModerate}
                    onAdd={body => actions.addComment(post, body)} onDelete={id => actions.deleteComment(post, id)} />
            )}
            {deleting && <DeletePostDialog post={post} onDelete={actions.deletePost} onClose={() => setDeleting(false)} />}
        </article>
    );
}
