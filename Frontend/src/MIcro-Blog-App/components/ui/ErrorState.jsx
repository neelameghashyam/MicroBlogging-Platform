import { CircleAlert } from 'lucide-react';
import Button from './Button';
import styles from './StateMessage.module.css';

export default function ErrorState({ title = 'Something went wrong', message, onRetry, action }) {
    return (
        <div className={`${styles.state} ${styles.error}`} role="alert">
            <span className={styles.icon}><CircleAlert size={22} aria-hidden="true" /></span>
            <h2>{title}</h2>
            {message && <p>{message}</p>}
            <div className={styles.actions}>
                {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
                {action}
            </div>
        </div>
    );
}
