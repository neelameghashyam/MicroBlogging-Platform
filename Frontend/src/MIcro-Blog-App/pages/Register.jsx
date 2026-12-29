import { useState, useContext } from 'react';
import { Link } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import AuthLayout from '../components/auth/AuthLayout';
import PasswordRules from '../components/auth/PasswordRules';
import Button from '../components/ui/Button';
import FormField from '../components/ui/FormField';
import { looksLikeEmail } from '../utils/format';
import { isStrongPassword } from '../utils/password';
import styles from '../components/auth/AuthForm.module.css';

export default function Register() {
    const { handleRegister } = useContext(AuthContext);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);
    const [sentTo, setSentTo] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        const found = {};
        if (!looksLikeEmail(email)) found.email = 'Enter a valid email address.';
        if (!isStrongPassword(password)) found.password = 'Your password needs to meet every requirement below.';
        setErrors(found);
        setMessage('');
        if (Object.keys(found).length > 0) return;

        setSaving(true);
        const result = await handleRegister({ email, password });
        setSaving(false);
        if (result.checkEmail) setSentTo(email.trim());
        if (!result.ok) {
            setErrors(result.fields);
            if (Object.keys(result.fields).length === 0) setMessage(result.message);
        }
    };

    if (sentTo) {
        return (
            <AuthLayout title="Check your email" footer={<>Already have an account? <Link to="/login">Log in</Link></>}
                description={<>We sent an email to <strong>{sentTo}</strong>. Open the link in it within 24 hours to finish creating your account.</>}>
                <Button variant="secondary" onClick={() => setSentTo('')}>Use a different email</Button>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout title="Create your account" description="Join MicroBlog to post, comment and follow people."
            footer={<>Already have an account? <Link to="/login">Log in</Link></>}>
            <form className={styles.form} onSubmit={handleSubmit} noValidate>
                {message && <p className={styles.message} role="alert">{message}</p>}
                <FormField label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} error={errors.email} autoComplete="email" placeholder="you@example.com" />
                <FormField label="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} error={errors.password} autoComplete="new-password" />
                <PasswordRules value={password} />
                <Button type="submit" loading={saving}>Create account</Button>
            </form>
        </AuthLayout>
    );
}
