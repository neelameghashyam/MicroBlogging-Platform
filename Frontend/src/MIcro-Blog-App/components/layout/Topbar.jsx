import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, Menu as MenuIcon } from 'lucide-react';
import AuthContext from '../../context/AuthContext';
import Menu from '../ui/Menu';
import Brand from './Brand';
import ThemeButton from './ThemeButton';
import { navItemsFor } from './navItems';
import styles from './Topbar.module.css';

// Mobile header: holds the links that don't fit in the bottom bar
export default function Topbar() {
    const { state, handleLogout } = useContext(AuthContext);

    return (
        <header className={styles.topbar}>
            <Link to="/my-feed" aria-label="MicroBlog home"><Brand /></Link>
            <Menu label="More pages" icon={MenuIcon}>
                {navItemsFor(state.user.role).filter(item => !item.short).map(({ to, label, icon: Icon }) => (
                    <Link key={to} to={to}><Icon size={18} aria-hidden="true" />{label}</Link>
                ))}
                <ThemeButton showLabel />
                <button type="button" onClick={handleLogout}><LogOut size={18} aria-hidden="true" />Log out</button>
            </Menu>
        </header>
    );
}
