import usePageTitle from '../../hooks/usePageTitle';
import UserAvatar from '../ui/UserAvatar';
import styles from './ProfileHeader.module.css';

// action: the button next to the picture. children: shown under the bio.
export default function ProfileHeader({ profile, action, children }) {
    usePageTitle(profile.userName);

    return (
        <header className={styles.header}>
            <div className={styles.cover} />
            <div className={styles.details}>
                <div className={styles.top}>
                    <span className={styles.avatar}><UserAvatar name={profile.userName} file={profile.file} size={96} /></span>
                    {action}
                </div>
                <h1>{profile.userName}</h1>
                {profile.bio && <p className={styles.bio}>{profile.bio}</p>}
                {children}
            </div>
        </header>
    );
}
