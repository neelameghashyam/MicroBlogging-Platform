import { usePeople } from '../../context/PeopleContext';
import { plural } from '../../utils/format';
import UserAvatar from '../ui/UserAvatar';
import FollowButton from './FollowButton';
import PersonLink from './PersonLink';
import styles from './UserCard.module.css';

export default function UserCard({ person }) {
    const { followerCount } = usePeople();

    return (
        <article className={styles.card}>
            <div className={styles.header}>
                <PersonLink id={person.user} decorative><UserAvatar name={person.userName} file={person.file} size={48} /></PersonLink>
                <div className={styles.identity}>
                    <h2><PersonLink id={person.user}>{person.userName}</PersonLink></h2>
                    <span>{plural(followerCount(person), 'follower')}</span>
                </div>
            </div>
            <p className={styles.bio}>{person.bio || 'No bio yet.'}</p>
            <FollowButton userId={person.user} name={person.userName} />
        </article>
    );
}
