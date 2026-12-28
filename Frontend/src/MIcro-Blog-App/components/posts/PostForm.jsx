import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import styles from './PostForm.module.css';

// Used to create and edit posts. onSubmit resolves to { ok, message, fields }.
export default function PostForm({ initial = {}, submitLabel, onSubmit, onCancel, allowFile = false, autoFocus = false }) {
    const [values, setValues] = useState({ title: initial.title || '', body: initial.body || '', keywords: initial.keywords || '' });
    const [file, setFile] = useState(null);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);
    const fileInput = useRef(null);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setValues(current => ({ ...current, [name]: value }));
        setErrors(current => ({ ...current, [name]: undefined }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const found = {};
        if (!values.title.trim()) found.title = 'Give your post a title.';
        if (!values.body.trim()) found.body = 'Write something before publishing.';
        setErrors(found);
        setMessage('');
        if (Object.keys(found).length > 0) return;

        setSaving(true);
        const result = await onSubmit({ ...values, file });
        setSaving(false);
        if (!result.ok) {
            setErrors(result.fields || {});
            setMessage(result.message);
        }
    };

    return (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {message && <p className={styles.message} role="alert">{message}</p>}
            <FormField label="Title" name="title" value={values.title} onChange={handleChange} error={errors.title}
                placeholder="What is it about?" maxLength={255} autoFocus={autoFocus} />
            <FormField label="Content" as="textarea" name="body" value={values.body} onChange={handleChange} error={errors.body}
                placeholder="Share your thoughts…" maxLength={5000} rows={5} count />
            <FormField label="Keywords" name="keywords" value={values.keywords} onChange={handleChange} error={errors.keywords}
                placeholder="react, design, travel" hint="Optional. Separate keywords with commas." maxLength={255} />
            <div className={styles.footer}>
                {allowFile && (
                    <div className={styles.file}>
                        <input ref={fileInput} type="file" accept="image/*,video/*" className="sr-only" tabIndex={-1} aria-label="Photo or video"
                            onChange={e => setFile(e.target.files[0] || null)} />
                        <Button variant="ghost" size="sm" icon={ImagePlus} onClick={() => fileInput.current.click()}>
                            {file ? 'Change file' : 'Add photo or video'}
                        </Button>
                        {file && (
                            <span className={styles.fileName}>
                                <span>{file.name}</span>
                                <button type="button" aria-label="Remove file" onClick={() => { setFile(null); fileInput.current.value = ''; }}>
                                    <X size={16} />
                                </button>
                            </span>
                        )}
                    </div>
                )}
                <div className={styles.actions}>
                    {onCancel && <Button variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>}
                    <Button type="submit" loading={saving}>{submitLabel}</Button>
                </div>
            </div>
        </form>
    );
}
