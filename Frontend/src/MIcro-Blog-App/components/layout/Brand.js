import styles from './Brand.module.css';

export default function Brand({ compact }) {
    return (
        <span className={`${styles.brand} ${compact ? styles.compact : ''}`}>
            <span className={styles.mark} aria-hidden="true">m</span>
            <span className={styles.name}>MicroBlog</span>
        </span>
    );
}
