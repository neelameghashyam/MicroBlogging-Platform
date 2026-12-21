import { useContext, useState } from 'react';
import AuthContext from '../../context/AuthContext';
import { usePeople } from '../../context/PeopleContext';
import UserAvatar from '../ui/UserAvatar';
import PostForm from './PostForm';
import styles from './PostComposer.module.css';

// Starts as a single line unless alwaysOpen is set
export default function PostComposer({ alwaysOpen = false, onPublished, onCancel }) {
    const { state, handlePostCreation } = useContext(AuthContext);
    const { me } = usePeople();
    const [open, setOpen] = useState(alwaysOpen);
    const name = me?.userName || state.user.email;

    const handleSubmit = async ({ title, body, keywords, file }) => {
        const formData = new FormData();
        formData.append('title', title);
        formData.append('body', body);
        formData.append('keywords', keywords);
        if (file) formData.append('file', file);

        const result = await handlePostCreation(formData);
        if (result.ok) {
            if (!alwaysOpen) setOpen(false);
            onPublished();
        }
        return result;
    };

    if (!open) {
        return (
            <button type="button" className={styles.prompt} onClick={() => setOpen(true)}>
                <UserAvatar name={name} file={me?.file} />
                <span>Share something with your community…</span>
            </button>
        );
    }

    return (
        <section className={styles.composer} aria-label="Create a post">
            <div className={styles.author}>
                <UserAvatar name={name} file={me?.file} />
                <strong>{name}</strong>
            </div>
            <PostForm submitLabel="Publish" allowFile autoFocus onSubmit={handleSubmit} onCancel={alwaysOpen ? onCancel : () => setOpen(false)} />
        </section>
    );
}
