import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { usePerson } from '../../context/PeopleContext';
import { fullDate, timeAgo } from '../../utils/format';
import PersonLink from '../people/PersonLink';
import UserAvatar from '../ui/UserAvatar';
import styles from './CommentSection.module.css';

export default function CommentItem({ comment, canDelete, onDelete }) {
    const { name, file } = usePerson(comment.user);
    const [deleting, setDeleting] = useState(false);

    const handleDelete = async () => {
        setDeleting(true);
        if (!await onDelete(comment._id)) setDeleting(false);
    };

    return (
        <li className={styles.comment}>
            <PersonLink id={comment.user} decorative><UserAvatar name={name} file={file} size={32} /></PersonLink>
            <div className={styles.text}>
                <div className={styles.meta}>
                    <strong><PersonLink id={comment.user}>{name}</PersonLink></strong>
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
