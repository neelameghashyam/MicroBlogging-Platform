import usePageTitle from '../../hooks/usePageTitle';
import Brand from '../layout/Brand';
import styles from './AuthLayout.module.css';

// pageTitle: for the browser tab, when the heading doesn't say what the page is
export default function AuthLayout({ title, pageTitle = title, description, footer, children }) {
    usePageTitle(pageTitle);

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
