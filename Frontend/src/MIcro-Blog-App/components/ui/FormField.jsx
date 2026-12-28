import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import styles from './FormField.module.css';

export default function FormField({ label, hint, error, as: Control = 'input', type = 'text', count, ...props }) {
    const id = useId();
    const [revealed, setRevealed] = useState(false);
    const isPassword = type === 'password';
    const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;

    return (
        <div className={styles.field}>
            <div className={styles.labelRow}>
                <label htmlFor={id}>{label}</label>
                {count && <span className={styles.count}>{(props.value || '').length} / {props.maxLength}</span>}
            </div>
            <div className={styles.control}>
                <Control
                    id={id}
                    className={`${styles.input} ${isPassword ? styles.withToggle : ''}`}
                    type={Control === 'input' ? (isPassword && revealed ? 'text' : type) : undefined}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={describedBy}
                    {...props}
                />
                {isPassword && (
                    <button type="button" className={styles.toggle} aria-label={revealed ? 'Hide password' : 'Show password'} onClick={() => setRevealed(!revealed)}>
                        {revealed ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                )}
            </div>
            {error && <p id={`${id}-error`} className={styles.error}>{error}</p>}
            {hint && <p id={`${id}-hint`} className={styles.hint}>{hint}</p>}
        </div>
    );
}
