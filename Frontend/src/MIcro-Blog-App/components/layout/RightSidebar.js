import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePeople } from '../../context/PeopleContext';
import { fetchAllPosts } from '../../utils/api';
import { countTopics } from '../../utils/format';
import TrendingTopics from '../posts/TrendingTopics';
import FollowButton from '../people/FollowButton';
import Button from '../ui/Button';
import UserAvatar from '../ui/UserAvatar';
import styles from './RightSidebar.module.css';

// Each section is left out when there is no real data for it
export default function RightSidebar() {
    const { me, others, status, isFollowing } = usePeople();
    const [topics, setTopics] = useState([]);
    const [suggestions, setSuggestions] = useState([]);

    useEffect(() => {
        fetchAllPosts()
            .then(posts => setTopics(countTopics(posts).slice(0, 6)))
            .catch(err => console.error('Error loading topics:', err));
    }, []);

    // Picked once, so people don't jump out of the list the moment you follow them
    useEffect(() => {
        if (status === 'ready') setSuggestions(others.filter(p => !isFollowing(p.user)).slice(0, 3).map(p => p.user));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status]);

    if (status !== 'ready') return <aside className={styles.aside} />;

    const suggested = others.filter(p => suggestions.includes(p.user));

    return (
        <aside className={styles.aside} aria-label="More on MicroBlog">
            <section className={styles.card}>
                {me ? (
                    <>
                        <Link to="/profile" className={styles.person}>
                            <UserAvatar name={me.userName} file={me.file} size={44} />
                            <strong>{me.userName}</strong>
                        </Link>
                        <dl className={styles.counts}>
                            <div><dt>Followers</dt><dd>{me.followers?.length || 0}</dd></div>
                            <div><dt>Following</dt><dd>{me.following?.length || 0}</dd></div>
                        </dl>
                    </>
                ) : (
                    <>
                        <h2>Finish setting up</h2>
                        <p>Add your name and picture so people can recognise you.</p>
                        <Button to="/profile-creation" size="sm">Create profile</Button>
                    </>
                )}
            </section>

            {topics.length > 0 && (
                <section className={styles.card}>
                    <h2>Popular topics</h2>
                    <TrendingTopics topics={topics} />
                </section>
            )}

            {me && suggested.length > 0 && (
                <section className={styles.card}>
                    <h2>People to follow</h2>
                    <ul className={styles.suggestions}>
                        {suggested.map(person => (
                            <li key={person._id}>
                                <UserAvatar name={person.userName} file={person.file} size={36} />
                                <strong>{person.userName}</strong>
                                <FollowButton userId={person.user} name={person.userName} />
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </aside>
    );
}
