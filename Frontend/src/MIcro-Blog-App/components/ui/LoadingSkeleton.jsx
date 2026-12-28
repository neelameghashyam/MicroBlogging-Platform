import styles from './LoadingSkeleton.module.css';

export default function LoadingSkeleton({ count = 3, lines = 3 }) {
    return (
        <div className={styles.stack} role="status">
            <span className="sr-only">Loading</span>
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className={styles.card} aria-hidden="true">
                    <div className={styles.header}>
                        <span className={styles.avatar} />
                        <span className={styles.name} />
                    </div>
                    {Array.from({ length: lines }, (_, line) => <span key={line} className={styles.line} />)}
                </div>
            ))}
        </div>
    );
}
