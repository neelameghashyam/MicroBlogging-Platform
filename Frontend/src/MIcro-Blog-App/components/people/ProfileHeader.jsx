import { Pencil } from 'lucide-react';
import Button from '../ui/Button';
import UserAvatar from '../ui/UserAvatar';
import styles from './ProfileHeader.module.css';

export default function ProfileHeader({ profile, onEdit }) {
    return (
        <header className={styles.header}>
            <div className={styles.cover} />
            <div className={styles.details}>
                <div className={styles.top}>
                    <span className={styles.avatar}><UserAvatar name={profile.userName} file={profile.file} size={96} /></span>
                    <Button variant="secondary" size="sm" icon={Pencil} onClick={onEdit}>Edit profile</Button>
                </div>
                <h1>{profile.userName}</h1>
                {profile.bio && <p>{profile.bio}</p>}
            </div>
        </header>
    );
}
