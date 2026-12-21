import { useEffect, useId, useRef } from 'react';
import Button from './Button';
import styles from './ConfirmDialog.module.css';

// Mount it to open it. The native dialog keeps focus inside and handles Escape.
export default function ConfirmDialog({ title, children, confirmLabel = 'Confirm', variant = 'danger', busy, onConfirm, onCancel }) {
    const ref = useRef(null);
    const id = useId();

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog.open) dialog.showModal();
        return () => dialog.close();
    }, []);

    return (
        <dialog ref={ref} className={styles.dialog} aria-labelledby={id}
            onCancel={(e) => { e.preventDefault(); if (!busy) onCancel(); }}>
            <h2 id={id}>{title}</h2>
            <div className={styles.body}>{children}</div>
            <div className={styles.actions}>
                <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
                <Button variant={variant} onClick={onConfirm} loading={busy}>{confirmLabel}</Button>
            </div>
        </dialog>
    );
}
