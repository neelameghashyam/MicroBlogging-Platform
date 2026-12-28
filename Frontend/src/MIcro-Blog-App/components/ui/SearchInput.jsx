import { Search } from 'lucide-react';
import styles from './SearchInput.module.css';

export default function SearchInput({ label, value, onChange }) {
    return (
        <div className={styles.search}>
            <Search size={18} aria-hidden="true" />
            <input type="search" aria-label={label} placeholder={label} value={value} onChange={e => onChange(e.target.value)} />
        </div>
    );
}
