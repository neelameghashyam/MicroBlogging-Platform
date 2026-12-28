import { useContext, useState } from 'react';
import AuthContext from '../../context/AuthContext';
import { usePeople } from '../../context/PeopleContext';
import Button from '../ui/Button';
import UserAvatar from '../ui/UserAvatar';
import CommentItem from './CommentItem';
import styles from './CommentSection.module.css';

export default function CommentSection({ post, canModerate, onAdd, onDelete }) {
    const { state } = useContext(AuthContext);
    const { me } = usePeople();
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSending(true);
        if (await onAdd(text)) setText('');
        setSending(false);
    };

    return (
        <div className={styles.section}>
            {post.comments.length > 0 ? (
                <ul className={styles.list}>
                    {post.comments.map(comment => (
                        <CommentItem key={comment._id} comment={comment} onDelete={onDelete}
                            canDelete={canModerate || comment.user === state.user._id} />
                    ))}
                </ul>
            ) : <p className={styles.empty}>No comments yet. Start the conversation.</p>}

            <form className={styles.form} onSubmit={handleSubmit}>
                <UserAvatar name={me?.userName || state.user.email} file={me?.file} size={32} />
                <textarea rows={1} aria-label="Write a comment" placeholder="Write a comment…" maxLength={5000}
                    value={text} onChange={e => setText(e.target.value)} />
                <Button type="submit" size="sm" loading={sending} disabled={!text.trim()}>Reply</Button>
            </form>
        </div>
    );
}
