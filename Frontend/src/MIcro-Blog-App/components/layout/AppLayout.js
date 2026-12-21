import { useContext, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import AuthContext from '../../context/AuthContext';
import { PeopleProvider } from '../../context/PeopleContext';
import useMediaQuery from '../../hooks/useMediaQuery';
import Button from '../ui/Button';
import ErrorState from '../ui/ErrorState';
import LoadingSkeleton from '../ui/LoadingSkeleton';
import MobileNavigation from './MobileNavigation';
import RightSidebar from './RightSidebar';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import styles from './AppLayout.module.css';

const WIDE_PAGES = ['/listUsers'];

// Pages inside this layout can rely on state.user being loaded
export default function AppLayout() {
    const { state, accountError, loadAccount, handleLogout } = useContext(AuthContext);
    const { pathname } = useLocation();
    const isDesktop = useMediaQuery('(min-width: 1200px)');
    const wide = WIDE_PAGES.includes(pathname);

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    if (!state.user) {
        return (
            <main className={styles.starting}>
                {accountError ? (
                    <ErrorState title="We couldn't load your account" message="The server didn't respond as expected."
                        onRetry={loadAccount} action={<Button variant="ghost" size="sm" onClick={handleLogout}>Log out</Button>} />
                ) : <LoadingSkeleton />}
            </main>
        );
    }

    return (
        <PeopleProvider key={state.user._id}>
            <div className={styles.shell}>
                <Sidebar />
                <div className={styles.page}>
                    <Topbar />
                    <div className={styles.columns}>
                        <main className={`${styles.content} ${wide ? styles.wide : ''}`}><Outlet /></main>
                        {isDesktop && !wide && <RightSidebar />}
                    </div>
                </div>
                <MobileNavigation />
            </div>
        </PeopleProvider>
    );
}
