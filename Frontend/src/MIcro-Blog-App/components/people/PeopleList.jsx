import { useCallback } from 'react';
import usePagedList from '../../hooks/usePagedList';
import { fetchPeople } from '../../utils/api';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import ErrorState from '../ui/ErrorState';
import LoadingSkeleton from '../ui/LoadingSkeleton';
import UserAvatar from '../ui/UserAvatar';
import FollowButton from './FollowButton';
import PersonLink from './PersonLink';
import styles from './PeopleList.module.css';

// relation: 'followers' or 'following' of the logged-in user
export default function PeopleList({ relation, emptyTitle, emptyAction }) {
    const load = useCallback((skip) => fetchPeople(skip, { relation }), [relation]);
    const { items: people, status, reload, hasMore, loadMore, loadingMore } = usePagedList(load);

    if (status === 'loading') return <LoadingSkeleton lines={1} />;
    if (status === 'error') return <ErrorState title="Couldn't load people" message="Check your connection and try again." onRetry={reload} />;
    if (people.length === 0) return <EmptyState title={emptyTitle} action={emptyAction} />;

    return (
        <>
            <ul className={styles.list}>
                {people.map(person => (
                    <li key={person._id}>
                        <PersonLink id={person.user} decorative><UserAvatar name={person.userName} file={person.file} /></PersonLink>
                        <div className={styles.text}>
                            <strong><PersonLink id={person.user}>{person.userName}</PersonLink></strong>
                            {person.bio && <span>{person.bio}</span>}
                        </div>
                        <FollowButton userId={person.user} name={person.userName} />
                    </li>
                ))}
            </ul>
            {hasMore && <p className="load-more"><Button variant="secondary" loading={loadingMore} onClick={loadMore}>Show more people</Button></p>}
        </>
    );
}
