import usePageTitle from '../../hooks/usePageTitle';
import styles from './PageHeader.module.css';

export default function PageHeader({ title, description, action }) {
    usePageTitle(title);

    return (
        <header className={styles.header}>
            <div>
                <h1>{title}</h1>
                {description && <p>{description}</p>}
            </div>
            {action}
        </header>
    );
}
