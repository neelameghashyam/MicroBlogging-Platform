import styles from './Tabs.module.css';

// options: [{ value, label }]
export default function Tabs({ label, options, value, onChange }) {
    return (
        <div className={styles.tabs} role="group" aria-label={label}>
            {options.map(option => (
                <button type="button" key={option.value} aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
                    {option.label}
                </button>
            ))}
        </div>
    );
}
