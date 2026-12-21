import { Link } from 'react-router-dom';
import styles from './TrendingTopics.module.css';

// topics: [{ name, count }], counted from the keywords on real posts
export default function TrendingTopics({ topics, active }) {
    return (
        <ul className={styles.topics}>
            {topics.map(({ name, count }) => (
                <li key={name}>
                    <Link to={active === name ? '/allPosts' : `/allPosts?topic=${encodeURIComponent(name)}`}
                        className={active === name ? styles.active : undefined} aria-current={active === name || undefined}>
                        #{name} <span>{count}</span>
                    </Link>
                </li>
            ))}
        </ul>
    );
}
