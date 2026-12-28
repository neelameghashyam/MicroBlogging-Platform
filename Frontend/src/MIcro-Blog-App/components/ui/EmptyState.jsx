import { Inbox } from 'lucide-react';
import styles from './StateMessage.module.css';

export default function EmptyState({ icon: Icon = Inbox, title, children, action }) {
    return (
        <div className={styles.state}>
            <span className={styles.icon}><Icon size={22} aria-hidden="true" /></span>
            <h2>{title}</h2>
            {children && <p>{children}</p>}
            {action && <div className={styles.actions}>{action}</div>}
        </div>
    );
}
