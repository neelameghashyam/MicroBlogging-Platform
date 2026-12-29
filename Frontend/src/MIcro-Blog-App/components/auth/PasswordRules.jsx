import { Check, Circle } from 'lucide-react';
import { passwordRules } from '../../utils/password';
import styles from './PasswordRules.module.css';

export default function PasswordRules({ value }) {
    return (
        <ul className={styles.rules} aria-label="Password requirements">
            {passwordRules.map(({ label, test }) => {
                const met = value !== '' && test(value);
                return (
                    <li key={label} className={met ? styles.met : undefined}>
                        {met ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
                        {label}{met && <span className="sr-only"> (done)</span>}
                    </li>
                );
            })}
        </ul>
    );
}
