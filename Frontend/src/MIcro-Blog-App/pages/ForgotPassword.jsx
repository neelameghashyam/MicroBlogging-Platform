import { useContext, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import AuthLayout from '../components/auth/AuthLayout';
import Button from '../components/ui/Button';
import FormField from '../components/ui/FormField';
import { looksLikeEmail } from '../utils/format';
import styles from '../components/auth/AuthForm.module.css';

export default function ForgotPassword() {
    const { handleForgotPassword } = useContext(AuthContext);
    // The login page passes on what was already typed there
    const [email, setEmail] = useState(useLocation().state?.email || '');
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);
    const [sentTo, setSentTo] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        const valid = looksLikeEmail(email);
        setError(valid ? '' : 'Enter a valid email address.');
        setMessage('');
        if (!valid) return;

        setSaving(true);
        const result = await handleForgotPassword({ email });
        setSaving(false);
        if (result.ok) setSentTo(email.trim());
        else if (result.fields.email) setError(result.fields.email);
        else setMessage(result.message);
    };

    const footer = <>Remembered it? <Link to="/login">Log in</Link></>;

    if (sentTo) {
        return (
            <AuthLayout title="Check your email" footer={footer}
                description={<>If <strong>{sentTo}</strong> has an account, we sent it a link for choosing a new password. The link works for 1 hour.</>}>
                <Button variant="secondary" onClick={() => setSentTo('')}>Use a different email</Button>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout title="Forgot your password?" description="Enter your email and we'll send you a link for choosing a new one." footer={footer}>
            <form className={styles.form} onSubmit={handleSubmit} noValidate>
                {message && <p className={styles.message} role="alert">{message}</p>}
                <FormField label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} error={error} autoComplete="email" placeholder="you@example.com" />
                <Button type="submit" loading={saving}>Send link</Button>
            </form>
        </AuthLayout>
    );
}
