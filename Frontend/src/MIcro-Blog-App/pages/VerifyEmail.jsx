import { useContext, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import AuthLayout from '../components/auth/AuthLayout';
import Button from '../components/ui/Button';
import FormField from '../components/ui/FormField';
import styles from '../components/auth/AuthForm.module.css';

// Opened from the confirmation email: /verify-email#<token>
export default function VerifyEmail() {
    const { handleVerify } = useContext(AuthContext);
    const token = useLocation().hash.slice(1);
    const [password, setPassword] = useState('');
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!password) {
            setMessage('Enter your password.');
            return;
        }
        setMessage('');
        setSaving(true);
        const result = await handleVerify({ token, password });
        setSaving(false);
        if (!result.ok) setMessage(result.message);
    };

    if (!token) {
        return (
            <AuthLayout title="This link isn't complete" description="Open the link from your email again, or sign up once more to get a new one."
                footer={<Link to="/register">Back to sign up</Link>} />
        );
    }

    return (
        <AuthLayout title="Confirm your email" description="Enter the password you signed up with to activate your account."
            footer={<>Link not working? <Link to="/register">Sign up again</Link></>}>
            <form className={styles.form} onSubmit={handleSubmit} noValidate>
                {message && <p className={styles.message} role="alert">{message}</p>}
                <FormField label="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />
                <Button type="submit" loading={saving}>Activate account</Button>
            </form>
        </AuthLayout>
    );
}
