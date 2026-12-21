import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { usePeople } from '../../context/PeopleContext';
import { fullDate, timeAgo } from '../../utils/format';
import UserAvatar from '../ui/UserAvatar';
import styles from './CommentSection.module.css';

export default function CommentItem({ comment, canDelete, onDelete }) {
    const { profileOf, nameOf } = usePeople();
    const [deleting, setDeleting] = useState(false);
    const name = nameOf(comment.user);

    const handleDelete = async () => {
        setDeleting(true);
        if (!await onDelete(comment._id)) setDeleting(false);
    };

    return (
        <li className={styles.comment}>
            <UserAvatar name={name} file={profileOf(comment.user)?.file} size={32} />
            <div className={styles.text}>
                <div className={styles.meta}>
                    <strong>{name}</strong>
                    <time dateTime={comment.createdAt} title={fullDate(comment.createdAt)}>{timeAgo(comment.createdAt)}</time>
                </div>
                <p>{comment.body}</p>
            </div>
            {canDelete && (
                <button type="button" className={styles.delete} aria-label={`Delete comment by ${name}`} title="Delete comment" disabled={deleting} onClick={handleDelete}>
                    <Trash2 size={16} aria-hidden="true" />
                </button>
            )}
        </li>
    );
}
