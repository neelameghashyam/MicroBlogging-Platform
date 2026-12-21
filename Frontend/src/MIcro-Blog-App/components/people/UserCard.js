import { plural } from '../../utils/format';
import UserAvatar from '../ui/UserAvatar';
import FollowButton from './FollowButton';
import styles from './UserCard.module.css';

export default function UserCard({ person }) {
    return (
        <article className={styles.card}>
            <div className={styles.header}>
                <UserAvatar name={person.userName} file={person.file} size={48} />
                <div className={styles.identity}>
                    <h2>{person.userName}</h2>
                    <span>{plural(person.followers?.length || 0, 'follower')}</span>
                </div>
            </div>
            <p className={styles.bio}>{person.bio || 'No bio yet.'}</p>
            <FollowButton userId={person.user} name={person.userName} />
        </article>
    );
}
