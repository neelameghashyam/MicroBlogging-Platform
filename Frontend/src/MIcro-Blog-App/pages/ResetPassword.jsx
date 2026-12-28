import { useState, useContext } from 'react';
import { Link } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import PasswordRules from '../components/auth/PasswordRules';
import Button from '../components/ui/Button';
import FormField from '../components/ui/FormField';
import PageHeader from '../components/ui/PageHeader';
import { isStrongPassword } from '../utils/password';
import styles from '../components/auth/AuthForm.module.css';

export default function ResetPassword() {
    const { state, handleResetPassword } = useContext(AuthContext);
    const [password, setPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const found = {};
        if (!password) found.password = 'Enter your current password.';
        if (!isStrongPassword(newPassword)) found.newPassword = 'Your new password needs to meet every requirement below.';
        if (newPassword !== confirmPassword) found.confirmPassword = "The passwords don't match.";
        setErrors(found);
        setMessage('');
        if (Object.keys(found).length > 0) return;

        setSaving(true);
        const result = await handleResetPassword({ password, newPassword });
        setSaving(false);
        if (!result.ok) {
            // A current password that breaks the rules can't be the right one
            setMessage(result.fields.password ? 'Current password is incorrect.' : result.message);
        }
    };

    return (
        <>
            <PageHeader title="Reset Password" description="Enter your current password, then choose a new one." />
            <form className={`${styles.form} ${styles.card}`} onSubmit={handleSubmit} noValidate>
                {message && <p className={styles.message} role="alert">{message}</p>}
                <FormField label="Current password" type="password" value={password} onChange={e => setPassword(e.target.value)} error={errors.password} autoComplete="current-password" />
                <Link className={styles.aside} to="/forgot-password" state={{ email: state.user?.email }}>Forgot your current password?</Link>
                <FormField label="New password" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} error={errors.newPassword} autoComplete="new-password" />
                <PasswordRules value={newPassword} />
                <FormField label="Confirm new password" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} error={errors.confirmPassword} autoComplete="new-password" />
                <Button type="submit" loading={saving}>Change password</Button>
            </form>
        </>
    );
}
