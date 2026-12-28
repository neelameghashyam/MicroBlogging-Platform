import { useContext } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import AuthContext from '../../context/AuthContext';
import { usePeople } from '../../context/PeopleContext';
import UserAvatar from '../ui/UserAvatar';
import Brand from './Brand';
import ThemeButton from './ThemeButton';
import { navItemsFor } from './navItems';
import styles from './Sidebar.module.css';

export default function Sidebar() {
    const { state, handleLogout } = useContext(AuthContext);
    const { me } = usePeople();
    const name = me?.userName || state.user.email;

    return (
        <aside className={styles.sidebar}>
            <Link to="/my-feed" className={styles.home} aria-label="MicroBlog home"><Brand compact /></Link>
            <nav className={styles.nav} aria-label="Main">
                {navItemsFor(state.user.role).map(({ to, label, icon: Icon }) => (
                    <NavLink key={to} to={to} title={label} className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}>
                        <Icon size={20} aria-hidden="true" />
                        <span className={styles.label}>{label}</span>
                    </NavLink>
                ))}
            </nav>
            <div className={styles.account}>
                <UserAvatar name={name} file={me?.file} size={36} />
                <div className={styles.identity}>
                    <strong>{name}</strong>
                    <span>{state.user.role}</span>
                </div>
                <ThemeButton className={styles.theme} />
                <button type="button" className={styles.logout} aria-label="Log out" title="Log out" onClick={handleLogout}>
                    <LogOut size={18} aria-hidden="true" />
                </button>
            </div>
        </aside>
    );
}
