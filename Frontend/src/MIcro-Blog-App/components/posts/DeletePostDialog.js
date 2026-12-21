import { useState } from 'react';
import ConfirmDialog from '../ui/ConfirmDialog';

export default function DeletePostDialog({ post, onDelete, onClose }) {
    const [busy, setBusy] = useState(false);

    const handleConfirm = async () => {
        setBusy(true);
        // On success the post, and this dialog with it, is removed from the list
        if (!await onDelete(post)) onClose();
    };

    return (
        <ConfirmDialog title="Delete this post?" confirmLabel="Delete post" busy={busy} onConfirm={handleConfirm} onCancel={onClose}>
            “{post.title}” and its comments will be permanently deleted.
        </ConfirmDialog>
    );
}
