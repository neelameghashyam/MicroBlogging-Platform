import EmptyState from '../ui/EmptyState';
import UserAvatar from '../ui/UserAvatar';
import FollowButton from './FollowButton';
import styles from './PeopleList.module.css';

export default function PeopleList({ people, emptyTitle, emptyAction }) {
    if (people.length === 0) return <EmptyState title={emptyTitle} action={emptyAction} />;

    return (
        <ul className={styles.list}>
            {people.map(person => (
                <li key={person._id}>
                    <UserAvatar name={person.userName} file={person.file} />
                    <div className={styles.text}>
                        <strong>{person.userName}</strong>
                        {person.bio && <span>{person.bio}</span>}
                    </div>
                    <FollowButton userId={person.user} name={person.userName} />
                </li>
            ))}
        </ul>
    );
}
