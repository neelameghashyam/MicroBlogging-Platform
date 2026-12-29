import { useState, useContext } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import AuthLayout from '../components/auth/AuthLayout';
import Button from '../components/ui/Button';
import FormField from '../components/ui/FormField';
import styles from '../components/auth/AuthForm.module.css';

export default function Login() {
    const { handleLogin } = useContext(AuthContext);
    const from = useLocation().state?.from;
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!email.trim() || !password) {
            setMessage('Enter your email and password.');
            return;
        }
        setMessage('');
        setSaving(true);
        const result = await handleLogin({ email, password }, from);
        setSaving(false);
        if (!result.ok) setMessage(result.message);
    };

    return (
        <AuthLayout title="Welcome back" pageTitle="Log in" description="Log in to see what people are sharing."
            footer={<>New to MicroBlog? <Link to="/register">Create an account</Link></>}>
            <form className={styles.form} onSubmit={handleSubmit} noValidate>
                {message && <p className={styles.message} role="alert">{message}</p>}
                <FormField label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
                <FormField label="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />
                <Link className={styles.aside} to="/forgot-password" state={{ email: email.trim() }}>Forgot your password?</Link>
                <Button type="submit" loading={saving}>Log in</Button>
            </form>
        </AuthLayout>
    );
}
