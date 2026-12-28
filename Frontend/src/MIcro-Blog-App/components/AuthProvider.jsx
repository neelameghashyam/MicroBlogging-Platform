import { useReducer, useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import AuthContext from '../context/AuthContext';
import axios from '../config/axios';
import { getErrorMessage, getFieldErrors } from '../utils/api';

// session: 'checking' until the API has said whether the cookie is valid, then 'in' or 'out'
const initialState = {
    user: null,
    isLoggedIn: false,
    session: 'checking',
};

const reducer = (state, action) => {
    switch (action.type) {
        case 'LOGIN_USER':
            return { ...state, isLoggedIn: true, user: action.payload, session: 'in' };
        case 'LOGOUT_USER':
            return { ...state, isLoggedIn: false, user: null, session: 'out' };
        default:
            return state;
    }
};

const success = { ok: true, fields: {} };
const failure = (err, fallback) => ({ ok: false, message: getErrorMessage(err, fallback), fields: getFieldErrors(err) });

// Form handlers resolve to { ok, message, fields } so pages can show what went wrong
function AuthProvider(props) {
    const navigate = useNavigate();
    const navigateRef = useRef(navigate);
    navigateRef.current = navigate;
    const [state, dispatch] = useReducer(reducer, initialState);
    const [accountError, setAccountError] = useState(false);
    const sessionRef = useRef(state.session);
    sessionRef.current = state.session;

    const endSession = useCallback((message) => {
        dispatch({ type: 'LOGOUT_USER' });
        if (message) toast(message);
        navigateRef.current('/login');
    }, []);

    const loadAccount = useCallback(async () => {
        setAccountError(false);
        try {
            const { user, message } = (await axios.get('/api/user/session')).data;
            if (user) {
                dispatch({ type: 'LOGIN_USER', payload: user });
            } else {
                dispatch({ type: 'LOGOUT_USER' });
                // Only set when there was a session that ran out, not for a first visit
                if (message) toast(message);
            }
        } catch (err) {
            console.error('Error fetching user data:', err);
            setAccountError(true);
        }
    }, []);

    useEffect(() => {
        // Sessions used to be kept in localStorage; that copy is no longer used
        localStorage.removeItem('token');
        loadAccount();
    }, [loadAccount]);

    // Any 401 while logged in means the session ended (expired, password changed or account removed)
    useEffect(() => {
        const id = axios.interceptors.response.use(undefined, (err) => {
            const url = err.config?.url || '';
            if (err.response?.status === 401 && sessionRef.current === 'in' && !url.includes('/api/user/login') && !url.includes('/api/user/verify') && !url.includes('/api/user/reset')) {
                endSession('Your session has expired. Please log in again.');
            }
            return Promise.reject(err);
        });
        return () => axios.interceptors.response.eject(id);
    }, [endSession]);

    const handleRegister = async (formData) => {
        try {
            const response = await axios.post('/api/user/register', formData);
            // 202: the account is created once the emailed link is opened
            if (response.status === 202) return { ...success, checkEmail: true };
            toast.success('Account created. You can log in now.');
            navigate('/login');
            return success;
        } catch (err) {
            console.error('Registration error:', err);
            return failure(err, 'Registration failed. Please try again.');
        }
    };

    // Activates the account from the emailed link, which also logs in
    const handleVerify = async (formData) => {
        try {
            const response = await axios.post('/api/user/verify', formData);
            dispatch({ type: 'LOGIN_USER', payload: response.data });
            toast.success('Your account is ready.');
            navigate('/profile-creation', { replace: true });
            return success;
        } catch (err) {
            console.error('Verification error:', err);
            return failure(err, 'Could not activate your account. Please try again.');
        }
    };

    // People without a profile are asked to create one first
    const openHome = async (user, page, options) => {
        try {
            const { data: profile } = await axios.get(`/api/profile/get/${user._id}`);
            navigate(profile ? page : '/profile-creation', options);
        } catch (err) {
            navigate('/profile-creation', options);
        }
    };

    // from: the page to open afterwards, see PrivateRoute
    const handleLogin = async (formData, from) => {
        try {
            await axios.post('/api/user/login', formData);

            const userResponse = await axios.get('/api/user/account');
            dispatch({ type: 'LOGIN_USER', payload: userResponse.data });
            setAccountError(false);

            await openHome(userResponse.data, from || '/profile');
            return success;
        } catch (err) {
            console.error('Login error:', err);
            if ([400, 401].includes(err.response?.status)) {
                return { ok: false, message: 'Email or password is incorrect.', fields: {} };
            }
            return failure(err, 'Login failed. Please try again.');
        }
    };

    const handleLogout = async () => {
        try {
            await axios.post('/api/user/logout');
        } catch (err) {
            console.error('Logout error:', err);
        }
        endSession('You are logged out.');
    };

    const handleResetPassword = async (formData) => {
        try {
            await axios.put('/api/user/reset', formData);
            // Changing the password ends every session, this one included
            dispatch({ type: 'LOGOUT_USER' });
            toast.success('Your password has been changed. Please log in again.');
            navigate('/login');
            return success;
        } catch (err) {
            console.error('Password reset error:', err);
            return failure(err, 'Could not change your password. Please try again.');
        }
    };

    const handleForgotPassword = async (formData) => {
        try {
            await axios.post('/api/user/forgot', formData);
            return success;
        } catch (err) {
            console.error('Forgot password error:', err);
            return failure(err, 'Could not send the link. Please try again.');
        }
    };

    // Sets a new password from the emailed link, which also logs in
    const handleNewPassword = async (formData) => {
        try {
            const { data: user } = await axios.post('/api/user/new-password', formData);
            dispatch({ type: 'LOGIN_USER', payload: user });
            setAccountError(false);
            toast.success('Your password has been changed.');
            await openHome(user, '/profile', { replace: true });
            return success;
        } catch (err) {
            console.error('New password error:', err);
            return failure(err, 'Could not change your password. Please try again.');
        }
    };

    const handleProfileCreation = async (formData) => {
        try {
            await axios.post('/api/profile/create', formData);
            toast.success('Your profile is ready.');
            navigate('/profile');
            return success;
        } catch (err) {
            console.error('Profile creation error:', err);
            return failure(err, 'Could not create your profile. Please try again.');
        }
    };

    const handlePostCreation = async (formData) => {
        try {
            await axios.post('/api/post/create', formData);
            return success;
        } catch (err) {
            console.error('Post creation error:', err);
            return failure(err, 'Could not publish your post. Please try again.');
        }
    };

    return (
        <AuthContext.Provider
            value={{ state, session: state.session, accountError, loadAccount, handleRegister, handleVerify, handleLogin, handleLogout, handleResetPassword, handleForgotPassword, handleNewPassword, handleProfileCreation, handlePostCreation }}
        >
            {props.children}
        </AuthContext.Provider>
    );
}

export default AuthProvider;
