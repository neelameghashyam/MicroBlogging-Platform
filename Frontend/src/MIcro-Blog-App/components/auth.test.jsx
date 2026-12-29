import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useContext } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import AuthProvider from './AuthProvider';
import PrivateRoute from './PrivateRoute';
import AuthorizedRoute from './AuthorizedRoute';
import ForgotPassword from '../pages/ForgotPassword';
import Login from '../pages/Login';
import NewPassword from '../pages/NewPassword';
import Register from '../pages/Register';
import VerifyEmail from '../pages/VerifyEmail';
import axios from '../config/axios';

vi.mock('../config/axios', () => {
    const handlers = [];
    return {
        default: {
            defaults: { baseURL: 'http://api.test' },
            get: vi.fn(),
            post: vi.fn(),
            put: vi.fn(),
            interceptors: { response: { use: (ok, fail) => handlers.push(fail) - 1, eject: () => {}, handlers } },
        },
    };
});
vi.mock('react-toastify', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }) }));

const failed = (status, data = {}, url = '/api/x') => Object.assign(new Error(String(status)), { response: { status, data }, config: { url } });
const USER = { _id: 'u1', email: 'a@b.c', role: 'user' };

const session = (user, message = null) => axios.get.mockResolvedValueOnce({ data: { user, message } });

const Status = () => {
    const { session: status, state } = useContext(AuthContext);
    return <p>session:{status} user:{state.user?.email || 'none'}</p>;
};

const renderAt = (path) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <AuthProvider>
                <Status />
                <Routes>
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/verify-email" element={<VerifyEmail />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/new-password" element={<NewPassword />} />
                    <Route path="/private" element={<PrivateRoute><p>private page</p></PrivateRoute>} />
                    <Route path="/post/:id" element={<PrivateRoute><p>post page</p></PrivateRoute>} />
                    <Route path="/profile" element={<p>profile page</p>} />
                    <Route path="/profile-creation" element={<p>profile creation page</p>} />
                </Routes>
            </AuthProvider>
        </MemoryRouter>
    );

const loginHeading = () => screen.findByRole('heading', { name: 'Welcome back' });

beforeEach(() => {
    axios.interceptors.response.handlers.length = 0;
    localStorage.clear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('session', () => {
    it('opens private pages when the session cookie is valid', async () => {
        session(USER);
        renderAt('/private');
        expect(await screen.findByText('session:in user:a@b.c')).toBeInTheDocument();
        expect(screen.getByText('private page')).toBeInTheDocument();
    });

    it('sends visitors to the login page without logging an error', async () => {
        session(null);
        renderAt('/private');
        expect(await loginHeading()).toBeInTheDocument();
        expect(console.error).not.toHaveBeenCalled();
    });

    it('removes the old localStorage token', async () => {
        localStorage.setItem('token', 'old');
        session(null);
        renderAt('/private');
        await loginHeading();
        expect(localStorage.getItem('token')).toBeNull();
    });

    it('logs out when any request answers 401 later', async () => {
        session(USER);
        renderAt('/private');
        await screen.findByText('session:in user:a@b.c');
        const onError = axios.interceptors.response.handlers.at(-1);
        await act(() => onError(failed(401, {}, '/api/post/all-posts')).catch(() => {}));
        expect(await loginHeading()).toBeInTheDocument();
        expect(screen.getByText('session:out user:none')).toBeInTheDocument();
    });
});

describe('Login page', () => {
    it('names the browser tab', async () => {
        session(null);
        const { unmount } = renderAt('/login');
        await loginHeading();
        expect(document.title).toBe('Log in · MicroBlog');
        unmount();
        expect(document.title).toBe('MicroBlog');
    });

    const submit = async (email, password) => {
        const user = userEvent.setup();
        session(null);
        renderAt('/login');
        await screen.findByText('session:out user:none');
        if (email) await user.type(screen.getByLabelText('Email'), email);
        if (password) await user.type(screen.getByLabelText('Password'), password);
        await user.click(screen.getByRole('button', { name: 'Log in' }));
    };

    it('asks for both fields', async () => {
        await submit();
        expect(await screen.findByRole('alert')).toHaveTextContent('Enter your email and password.');
    });

    it('shows one message for a wrong email or password', async () => {
        axios.post.mockRejectedValueOnce(failed(401, {}, '/api/user/login'));
        await submit('a@b.c', 'Wrong@1234');
        expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    });

    it('shows the rate limit message', async () => {
        axios.post.mockRejectedValueOnce(failed(429, { error: 'Too many failed attempts.' }));
        await submit('a@b.c', 'Wrong@1234');
        expect(await screen.findByRole('alert')).toHaveTextContent('Too many failed attempts.');
    });

    it('opens the profile after logging in', async () => {
        axios.post.mockResolvedValueOnce({ data: { message: 'Logged in' } });
        axios.get.mockImplementation(async (url) => ({ data: url.includes('session') ? { user: null } : url.includes('account') ? USER : { userName: 'A' } }));
        const user = userEvent.setup();
        renderAt('/login');
        await user.type(screen.getByLabelText('Email'), 'a@b.c');
        await user.type(screen.getByLabelText('Password'), 'Demo@1234');
        await user.click(screen.getByRole('button', { name: 'Log in' }));
        expect(await screen.findByText('profile page')).toBeInTheDocument();
        expect(axios.post).toHaveBeenCalledWith('/api/user/login', { email: 'a@b.c', password: 'Demo@1234' });
        expect(localStorage.getItem('token')).toBeNull();
    });

    it.each([['/post/123', 'post page'], ['/private', 'profile page']])('after logging in from %s shows the %s', async (start, page) => {
        axios.post.mockResolvedValueOnce({ data: { message: 'Logged in' } });
        axios.get.mockImplementation(async (url) => ({ data: url.includes('session') ? { user: null } : url.includes('account') ? USER : { userName: 'A' } }));
        const user = userEvent.setup();
        renderAt(start);
        await user.type(await screen.findByLabelText('Email'), 'a@b.c');
        await user.type(screen.getByLabelText('Password'), 'Demo@1234');
        await user.click(screen.getByRole('button', { name: 'Log in' }));
        expect(await screen.findByText(page)).toBeInTheDocument();
    });
});

describe('sign-up', () => {
    const signUp = async () => {
        const user = userEvent.setup();
        session(null);
        renderAt('/register');
        await user.type(screen.getByLabelText('Email'), 'new@b.c');
        await user.type(screen.getByLabelText('Password'), 'Demo@1234');
        await user.click(screen.getByRole('button', { name: 'Create account' }));
    };

    it('asks to check the inbox when the email needs confirming', async () => {
        axios.post.mockResolvedValueOnce({ status: 202, data: {} });
        await signUp();
        expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
        expect(screen.getByText('new@b.c')).toBeInTheDocument();
    });

    it('goes to login when accounts are created straight away', async () => {
        axios.post.mockResolvedValueOnce({ status: 201, data: USER });
        await signUp();
        expect(await loginHeading()).toBeInTheDocument();
    });

    it('activates the account from the link and logs in', async () => {
        const user = userEvent.setup();
        session(null);
        renderAt('/verify-email#the-token');
        await screen.findByText('session:out user:none');
        axios.post.mockRejectedValueOnce(failed(401, { error: "That isn't the password you signed up with." }, '/api/user/verify'));
        await user.type(screen.getByLabelText('Password'), 'Wrong@1234');
        await user.click(screen.getByRole('button', { name: 'Activate account' }));
        expect(await screen.findByRole('alert')).toHaveTextContent("isn't the password");

        axios.post.mockResolvedValueOnce({ status: 201, data: USER });
        await user.click(screen.getByRole('button', { name: 'Activate account' }));
        expect(await screen.findByText('profile creation page')).toBeInTheDocument();
        expect(axios.post).toHaveBeenLastCalledWith('/api/user/verify', { token: 'the-token', password: 'Wrong@1234' });
        await waitFor(() => expect(screen.getByText('session:in user:a@b.c')).toBeInTheDocument());
    });

    it('explains an incomplete link', async () => {
        session(null);
        renderAt('/verify-email');
        expect(await screen.findByRole('heading', { name: "This link isn't complete" })).toBeInTheDocument();
    });
});

describe('forgotten password', () => {
    it('sends a link to the address typed on the login page', async () => {
        const user = userEvent.setup();
        session(null);
        renderAt('/login');
        await user.type(screen.getByLabelText('Email'), 'a@b.c');
        await user.click(screen.getByRole('link', { name: 'Forgot your password?' }));
        expect(screen.getByLabelText('Email')).toHaveValue('a@b.c');

        axios.post.mockResolvedValueOnce({ status: 202, data: {} });
        await user.click(screen.getByRole('button', { name: 'Send link' }));
        expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
        expect(axios.post).toHaveBeenLastCalledWith('/api/user/forgot', { email: 'a@b.c' });
    });

    it('checks the address and shows why a link could not be sent', async () => {
        const user = userEvent.setup();
        session(null);
        renderAt('/forgot-password');
        await user.type(screen.getByLabelText('Email'), 'nope');
        await user.click(screen.getByRole('button', { name: 'Send link' }));
        expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();

        axios.post.mockRejectedValueOnce(failed(429, { error: 'Already requested several times.' }));
        await user.type(screen.getByLabelText('Email'), '@b.co');
        await user.click(screen.getByRole('button', { name: 'Send link' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Already requested several times.');
    });

    const choose = async (password, confirm = password) => {
        const user = userEvent.setup();
        session(null);
        renderAt('/new-password#the-token');
        await screen.findByText('session:out user:none');
        await user.type(screen.getByLabelText('New password'), password);
        await user.type(screen.getByLabelText('Confirm new password'), confirm);
        await user.click(screen.getByRole('button', { name: 'Save and log in' }));
    };

    it('sets the new password from the link and logs in', async () => {
        axios.post.mockResolvedValueOnce({ data: USER });
        axios.get.mockImplementation(async (url) => ({ data: url.includes('session') ? { user: null } : { userName: 'A' } }));
        await choose('Newer@1234');
        expect(await screen.findByText('profile page')).toBeInTheDocument();
        expect(screen.getByText('session:in user:a@b.c')).toBeInTheDocument();
        expect(axios.post).toHaveBeenLastCalledWith('/api/user/new-password', { token: 'the-token', newPassword: 'Newer@1234' });
    });

    it('ticks off the same rules that are checked on saving', async () => {
        const user = userEvent.setup();
        session(null);
        renderAt('/new-password#the-token');
        expect(screen.queryAllByText('(done)')).toHaveLength(0);
        await user.type(screen.getByLabelText('New password'), ' Aa1!xyz'); // 8 characters with the space
        expect(screen.getAllByText('(done)')).toHaveLength(6);
    });

    it('refuses passwords that do not match', async () => {
        axios.post.mockClear();
        await choose('Newer@1234', 'Other@1234');
        expect(screen.getByText("The passwords don't match.")).toBeInTheDocument();
        expect(axios.post).not.toHaveBeenCalled();
    });

    it('explains an expired link', async () => {
        axios.post.mockRejectedValueOnce(failed(400, { error: 'This link has expired or was already used.' }));
        await choose('Newer@1234');
        expect(await screen.findByRole('alert')).toHaveTextContent('has expired');
    });

    it('explains an incomplete link', async () => {
        session(null);
        renderAt('/new-password');
        expect(await screen.findByRole('heading', { name: "This link isn't complete" })).toBeInTheDocument();
    });
});

describe('AuthorizedRoute', () => {
    const renderWith = (role) =>
        render(
            <MemoryRouter initialEntries={['/admin']}>
                <AuthContext.Provider value={{ state: { user: { role } } }}>
                    <Routes>
                        <Route path="/admin" element={<AuthorizedRoute permittedRoles={['admin', 'moderator']}><p>admin page</p></AuthorizedRoute>} />
                        <Route path="/forbidden" element={<p>forbidden page</p>} />
                    </Routes>
                </AuthContext.Provider>
            </MemoryRouter>
        );

    it('lets admins and moderators in', () => {
        renderWith('moderator');
        expect(screen.getByText('admin page')).toBeInTheDocument();
    });

    it('sends other users to the forbidden page', () => {
        renderWith('user');
        expect(screen.getByText('forbidden page')).toBeInTheDocument();
    });
});
