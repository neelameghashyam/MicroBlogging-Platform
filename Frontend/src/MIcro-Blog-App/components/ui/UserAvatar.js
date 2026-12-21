import { useEffect, useState } from 'react';
import { fileUrl } from '../../utils/api';
import styles from './UserAvatar.module.css';

const initials = (name) => (name || '?').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('');

// Decorative: the person's name is always shown next to it
export default function UserAvatar({ name, file, size = 40, src }) {
    const url = src || fileUrl(file);
    const [failed, setFailed] = useState(false);

    useEffect(() => setFailed(false), [url]);

    const style = { width: size, height: size, fontSize: Math.round(size * 0.36) };
    if (url && !failed) {
        return <img className={styles.avatar} style={style} src={url} alt="" onError={() => setFailed(true)} />;
    }
    return <span className={styles.avatar} style={style} aria-hidden="true">{initials(name)}</span>;
}
