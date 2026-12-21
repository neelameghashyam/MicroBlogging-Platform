import { useReducer, useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import AuthContext from '../context/AuthContext';
import axios from '../config/axios';
import { getErrorMessage, getFieldErrors } from '../utils/api';

const initialState = {
    user: null,
    isLoggedIn: false,
};

const reducer = (state, action) => {
    switch (action.type) {
        case 'LOGIN_USER':
            return { ...state, isLoggedIn: true, user: action.payload };
        case 'LOGOUT_USER':
            return { ...state, isLoggedIn: false, user: null };
        default:
            return state;
    }
};

const authHeaders = () => ({ headers: { 'Authorization': localStorage.getItem('token') } });

const success = { ok: true, fields: {} };
const failure = (err, fallback) => ({ ok: false, message: getErrorMessage(err, fallback), fields: getFieldErrors(err) });

// Form handlers resolve to { ok, message, fields } so pages can show what went wrong
function AuthProvider(props) {
    const navigate = useNavigate();
    const navigateRef = useRef(navigate);
    navigateRef.current = navigate;
    const [state, dispatch] = useReducer(reducer, initialState);
    const [accountError, setAccountError] = useState(false);

    const endSession = useCallback((message) => {
        localStorage.removeItem('token');
        dispatch({ type: 'LOGOUT_USER' });
        toast(message);
        navigateRef.current('/login');
    }, []);

    const loadAccount = useCallback(async () => {
        if (!localStorage.getItem('token')) return;
        setAccountError(false);
        try {
            const userResponse = await axios.get('/api/user/account', authHeaders());
            if (userResponse.data) {
                dispatch({ type: 'LOGIN_USER', payload: userResponse.data });
            } else {
                endSession('This account no longer exists.');
            }
        } catch (err) {
            console.error('Error fetching user data:', err);
            if (err.response?.status === 401) {
                endSession('Your session has expired. Please log in again.');
            } else {
                setAccountError(true);
            }
        }
    }, [endSession]);

    useEffect(() => {
        loadAccount();
    }, [loadAccount]);

    const handleRegister = async (formData) => {
        try {
            await axios.post('/api/user/register', formData);
            toast.success('Account created. You can log in now.');
            navigate('/login');
            return success;
        } catch (err) {
            console.error('Registration error:', err);
            return failure(err, 'Registration failed. Please try again.');
        }
    };

    const handleLogin = async (formData) => {
        try {
            const response = await axios.post('/api/user/login', formData);
            localStorage.setItem('token', response.data.token);

            const userResponse = await axios.get('/api/user/account', authHeaders());
            dispatch({ type: 'LOGIN_USER', payload: userResponse.data });
            setAccountError(false);

            try {
                const profileResponse = await axios.get(`/api/profile/get/${userResponse.data._id}`, authHeaders());
                navigate(profileResponse.data ? '/profile' : '/profile-creation');
            } catch (err) {
                navigate('/profile-creation');
            }
            return success;
        } catch (err) {
            console.error('Login error:', err);
            // The API also answers 400 when the password could never be valid
            if ([400, 404].includes(err.response?.status)) {
                return { ok: false, message: 'Email or password is incorrect.', fields: {} };
            }
            return failure(err, 'Login failed. Please try again.');
        }
    };

    const handleLogout = () => endSession('You are logged out.');

    const handleResetPassword = async (formData) => {
        try {
            await axios.put('/api/user/reset', formData, authHeaders());
            toast.success('Your password has been changed.');
            navigate('/login');
            return success;
        } catch (err) {
            console.error('Password reset error:', err);
            return failure(err, 'Could not change your password. Please try again.');
        }
    };

    const handleProfileCreation = async (formData) => {
        try {
            await axios.post('/api/profile/create', formData, authHeaders());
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
            await axios.post('/api/post/create', formData, authHeaders());
            return success;
        } catch (err) {
            console.error('Post creation error:', err);
            return failure(err, 'Could not publish your post. Please try again.');
        }
    };

    return (
        <AuthContext.Provider
            value={{ state, accountError, loadAccount, handleRegister, handleLogin, handleLogout, handleResetPassword, handleProfileCreation, handlePostCreation }}
        >
            {props.children}
        </AuthContext.Provider>
    );
}

export default AuthProvider;
