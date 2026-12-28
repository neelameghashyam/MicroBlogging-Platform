import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePeople } from '../../context/PeopleContext';
import { fetchPeople, fetchTopics } from '../../utils/api';
import TrendingTopics from '../posts/TrendingTopics';
import FollowButton from '../people/FollowButton';
import PersonLink from '../people/PersonLink';
import Button from '../ui/Button';
import UserAvatar from '../ui/UserAvatar';
import styles from './RightSidebar.module.css';

// Each section is left out when there is no real data for it
export default function RightSidebar() {
    const { me, status } = usePeople();
    const [topics, setTopics] = useState([]);
    const [suggestions, setSuggestions] = useState([]);

    useEffect(() => {
        fetchTopics(6)
            .then(setTopics)
            .catch(err => console.error('Error loading topics:', err));
    }, []);

    // Loaded once, so people don't jump out of the list the moment you follow them
    useEffect(() => {
        fetchPeople(0, { relation: 'suggested' })
            .then(people => setSuggestions(people.slice(0, 3)))
            .catch(err => console.error('Error loading suggestions:', err));
    }, []);

    if (status !== 'ready') return <aside className={styles.aside} />;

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

            {me && suggestions.length > 0 && (
                <section className={styles.card}>
                    <h2>People to follow</h2>
                    <ul className={styles.suggestions}>
                        {suggestions.map(person => (
                            <li key={person._id}>
                                <PersonLink id={person.user} decorative><UserAvatar name={person.userName} file={person.file} size={36} /></PersonLink>
                                <strong><PersonLink id={person.user}>{person.userName}</PersonLink></strong>
                                <FollowButton userId={person.user} name={person.userName} />
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </aside>
    );
}
