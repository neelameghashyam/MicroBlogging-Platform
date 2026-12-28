import { Link } from 'react-router-dom';
import { usePeople } from '../../context/PeopleContext';
import styles from './PersonLink.module.css';

// Links to someone's profile page, or to your own.
// decorative: for a picture next to the linked name, so screen readers and Tab meet one link, not two.
export default function PersonLink({ id, decorative = false, children }) {
    const { userId } = usePeople();
    const hidden = decorative ? { 'aria-hidden': true, tabIndex: -1 } : {};
    return <Link to={id === userId ? '/profile' : `/people/${id}`} className={decorative ? styles.picture : styles.name} {...hidden}>{children}</Link>;
}
