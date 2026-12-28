import { useContext, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import AuthLayout from '../components/auth/AuthLayout';
import PasswordRules from '../components/auth/PasswordRules';
import Button from '../components/ui/Button';
import FormField from '../components/ui/FormField';
import { isStrongPassword } from '../utils/password';
import styles from '../components/auth/AuthForm.module.css';

// Opened from the "forgot password" email: /new-password#<token>
export default function NewPassword() {
    const { handleNewPassword } = useContext(AuthContext);
    const token = useLocation().hash.slice(1);
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const found = {};
        if (!isStrongPassword(newPassword)) found.newPassword = 'Your new password needs to meet every requirement below.';
        if (newPassword !== confirmPassword) found.confirmPassword = "The passwords don't match.";
        setErrors(found);
        setMessage('');
        if (Object.keys(found).length > 0) return;

        setSaving(true);
        const result = await handleNewPassword({ token, newPassword });
        setSaving(false);
        if (result.ok) return;
        if (result.fields.newPassword) setErrors(result.fields);
        else setMessage(result.message);
    };

    if (!token) {
        return (
            <AuthLayout title="This link isn't complete" description="Open the link from your email again, or ask for a new one."
                footer={<Link to="/forgot-password">Get a new link</Link>} />
        );
    }

    return (
        <AuthLayout title="Choose a new password" description="You'll be logged out everywhere else."
            footer={<>Link not working? <Link to="/forgot-password">Get a new one</Link></>}>
            <form className={styles.form} onSubmit={handleSubmit} noValidate>
                {message && <p className={styles.message} role="alert">{message}</p>}
                <FormField label="New password" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} error={errors.newPassword} autoComplete="new-password" />
                <PasswordRules value={newPassword} />
                <FormField label="Confirm new password" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} error={errors.confirmPassword} autoComplete="new-password" />
                <Button type="submit" loading={saving}>Save and log in</Button>
            </form>
        </AuthLayout>
    );
}
