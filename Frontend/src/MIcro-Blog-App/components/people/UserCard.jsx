import { usePeople } from '../../context/PeopleContext';
import { plural } from '../../utils/format';
import UserAvatar from '../ui/UserAvatar';
import FollowButton from './FollowButton';
import styles from './UserCard.module.css';

export default function UserCard({ person }) {
    const { userId, isFollowing } = usePeople();
    // Counts your own follow as it is now, not as it was when the list was loaded
    const followers = (person.followers || []).filter(id => id !== userId).length + (isFollowing(person.user) ? 1 : 0);

    return (
        <article className={styles.card}>
            <div className={styles.header}>
                <UserAvatar name={person.userName} file={person.file} size={48} />
                <div className={styles.identity}>
                    <h2>{person.userName}</h2>
                    <span>{plural(followers, 'follower')}</span>
                </div>
            </div>
            <p className={styles.bio}>{person.bio || 'No bio yet.'}</p>
            <FollowButton userId={person.user} name={person.userName} />
        </article>
    );
}
