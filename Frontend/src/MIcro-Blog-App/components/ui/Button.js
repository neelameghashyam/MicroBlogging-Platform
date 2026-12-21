import { Link } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import styles from './Button.module.css';

// Renders a link when "to" is given, otherwise a button
export default function Button({ variant = 'primary', size = 'md', icon: Icon, loading, to, disabled, className = '', children, ...props }) {
    const classes = `${styles.button} ${styles[variant]} ${styles[size]} ${className}`;
    const content = (
        <>
            {loading ? <LoaderCircle size={16} className={styles.spinner} aria-hidden="true" /> : Icon && <Icon size={16} aria-hidden="true" />}
            {children}
        </>
    );
    if (to) return <Link to={to} className={classes} {...props}>{content}</Link>;
    return <button type="button" className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>{content}</button>;
}
