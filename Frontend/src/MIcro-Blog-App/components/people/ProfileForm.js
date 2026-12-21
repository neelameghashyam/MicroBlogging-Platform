import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import UserAvatar from '../ui/UserAvatar';
import styles from './ProfileForm.module.css';

// Used to create and edit a profile. onSubmit gets FormData and resolves to { ok, message, fields }.
export default function ProfileForm({ initial = {}, submitLabel, onSubmit, onCancel }) {
    const [userName, setUserName] = useState(initial.userName || '');
    const [bio, setBio] = useState(initial.bio || '');
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);
    const fileInput = useRef(null);

    useEffect(() => {
        if (!file) return;
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage('');
        if (userName.trim().length < 3) {
            setErrors({ userName: 'Use at least 3 characters.' });
            return;
        }
        setErrors({});
        const formData = new FormData();
        formData.append('userName', userName);
        formData.append('bio', bio);
        if (file) formData.append('file', file);

        setSaving(true);
        const result = await onSubmit(formData);
        setSaving(false);
        if (!result.ok) {
            setErrors(result.fields || {});
            setMessage(result.message);
        }
    };

    return (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {message && <p className={styles.message} role="alert">{message}</p>}
            <div className={styles.picture}>
                <UserAvatar name={userName} file={initial.file} src={preview} size={72} />
                <div>
                    <input ref={fileInput} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Profile picture"
                        onChange={e => e.target.files[0] && setFile(e.target.files[0])} />
                    <Button variant="secondary" size="sm" icon={Camera} onClick={() => fileInput.current.click()}>
                        {file || initial.file ? 'Change picture' : 'Add picture'}
                    </Button>
                </div>
            </div>
            <FormField label="Name" value={userName} onChange={e => setUserName(e.target.value)} error={errors.userName}
                placeholder="How should people know you?" maxLength={30} autoComplete="nickname" />
            <FormField label="Bio" as="textarea" value={bio} onChange={e => setBio(e.target.value)} error={errors.bio}
                placeholder="A short introduction" maxLength={500} rows={3} count />
            <div className={styles.actions}>
                {onCancel && <Button variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>}
                <Button type="submit" loading={saving}>{submitLabel}</Button>
            </div>
        </form>
    );
}
