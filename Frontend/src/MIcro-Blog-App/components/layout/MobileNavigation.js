import { useContext } from 'react';
import { NavLink } from 'react-router-dom';
import AuthContext from '../../context/AuthContext';
import { navItemsFor } from './navItems';
import styles from './MobileNavigation.module.css';

export default function MobileNavigation() {
    const { state } = useContext(AuthContext);

    return (
        <nav className={styles.bar} aria-label="Main">
            {navItemsFor(state.user.role).filter(item => item.short).map(({ to, short, icon: Icon }) => (
                <NavLink key={to} to={to} className={({ isActive }) => (isActive ? styles.active : undefined)}>
                    <Icon size={22} aria-hidden="true" />
                    {short}
                </NavLink>
            ))}
        </nav>
    );
}
