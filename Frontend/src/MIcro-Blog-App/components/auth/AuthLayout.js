import Brand from '../layout/Brand';
import styles from './AuthLayout.module.css';

export default function AuthLayout({ title, description, footer, children }) {
    return (
        <main className={styles.page}>
            <div className={styles.panel}>
                <Brand />
                <header>
                    <h1>{title}</h1>
                    {description && <p>{description}</p>}
                </header>
                {children}
            </div>
            {footer && <p className={styles.footer}>{footer}</p>}
        </main>
    );
}
