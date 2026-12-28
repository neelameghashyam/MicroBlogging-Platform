import { useEffect, useRef, useState } from 'react';
import styles from './Menu.module.css';

// A button that opens a small list of links and actions
export default function Menu({ label, icon: Icon, children }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    const buttonRef = useRef(null);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (e) => !ref.current.contains(e.target) && setOpen(false);
        const onKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            setOpen(false);
            buttonRef.current.focus();
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    return (
        <div className={styles.wrapper} ref={ref}>
            <button type="button" ref={buttonRef} className={styles.trigger} aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}>
                <Icon size={20} aria-hidden="true" />
            </button>
            {open && <div className={styles.list} onClick={() => setOpen(false)}>{children}</div>}
        </div>
    );
}
