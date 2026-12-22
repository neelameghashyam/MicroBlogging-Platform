import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useContext } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import AuthProvider from './AuthProvider';
import PrivateRoute from './PrivateRoute';
import AuthorizRoute from './AuthorizeRoute';
import Login from '../pages/Login';
import mockAxios from '../config/axios';

jest.mock('../config/axios', () => {
    const handlers = [];
    return {
        defaults: { baseURL: 'http://api.test' },
        get: jest.fn(),
        post: jest.fn(),
        put: jest.fn(),
        interceptors: {
            response: {
                // Plain functions: react-scripts resets jest.fn mocks before each test
                use: (ok, fail) => handlers.push(fail) - 1,
                eject: () => {},
                handlers,
            },
        },
    };
});
jest.mock('react-toastify', () => ({ toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() }) }));

const unauthorized = (url) => Object.assign(new Error('401'), { response: { status: 401, data: {} }, config: { url } });
const USER = { _id: 'u1', email: 'a@b.c', role: 'user' };

const Status = () => {
    const { session, state } = useContext(AuthContext);
    return <p>session:{session} user:{state.user?.email || 'none'}</p>;
};

const renderApp = (path = '/private') =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <AuthProvider>
                <Status />
                <Routes>
                    <Route path="/login" element={<p>login page</p>} />
                    <Route path="/private" element={<PrivateRoute><p>private page</p></PrivateRoute>} />
                    <Route path="/profile" element={<p>profile page</p>} />
                </Routes>
            </AuthProvider>
        </MemoryRouter>
    );

beforeEach(() => {
    jest.clearAllMocks();
    mockAxios.interceptors.response.handlers.length = 0;
    localStorage.clear();
});

describe('AuthProvider and PrivateRoute', () => {
    it('opens private pages when the session cookie is valid', async () => {
        mockAxios.get.mockResolvedValueOnce({ data: USER });
        renderApp();
        expect(await screen.findByText('session:in user:a@b.c')).toBeInTheDocument();
        expect(screen.getByText('private page')).toBeInTheDocument();
    });

    it('sends visitors without a session to the login page', async () => {
        mockAxios.get.mockRejectedValueOnce(unauthorized('/api/user/account'));
        renderApp();
        expect(await screen.findByText('login page')).toBeInTheDocument();
    });

    it('removes the old localStorage token', async () => {
        localStorage.setItem('token', 'old');
        mockAxios.get.mockRejectedValueOnce(unauthorized('/api/user/account'));
        renderApp();
        await screen.findByText('login page');
        expect(localStorage.getItem('token')).toBeNull();
    });

    it('logs out when any request answers 401 later', async () => {
        mockAxios.get.mockResolvedValueOnce({ data: USER });
        renderApp();
        await screen.findByText('session:in user:a@b.c');
        const onError = mockAxios.interceptors.response.handlers.at(-1);
        await act(async () => {
            await onError(unauthorized('/api/post/all-posts')).catch(() => {});
        });
        expect(await screen.findByText('login page')).toBeInTheDocument();
        expect(screen.getByText('session:out user:none')).toBeInTheDocument();
    });
});

describe('Login page', () => {
    const renderLogin = () => {
        mockAxios.get.mockRejectedValueOnce(unauthorized('/api/user/account'));
        render(
            <MemoryRouter initialEntries={['/login']}>
                <AuthProvider>
                    <Routes>
                        <Route path="/login" element={<Login />} />
                        <Route path="/profile" element={<p>profile page</p>} />
                    </Routes>
                </AuthProvider>
            </MemoryRouter>
        );
    };

    it('asks for both fields', async () => {
        renderLogin();
        userEvent.click(screen.getByRole('button', { name: 'Log in' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Enter your email and password.');
    });

    it('shows one message for a wrong email or password', async () => {
        renderLogin();
        mockAxios.post.mockRejectedValueOnce(unauthorized('/api/user/login'));
        userEvent.type(screen.getByLabelText('Email'), 'a@b.c');
        userEvent.type(screen.getByLabelText('Password'), 'Wrong@1234');
        userEvent.click(screen.getByRole('button', { name: 'Log in' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    });

    it('shows the rate limit message', async () => {
        renderLogin();
        mockAxios.post.mockRejectedValueOnce({ response: { status: 429, data: { error: 'Too many failed attempts.' } }, config: {} });
        userEvent.type(screen.getByLabelText('Email'), 'a@b.c');
        userEvent.type(screen.getByLabelText('Password'), 'Wrong@1234');
        userEvent.click(screen.getByRole('button', { name: 'Log in' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Too many failed attempts.');
    });

    it('logs in with the cookie and opens the profile', async () => {
        renderLogin();
        mockAxios.post.mockResolvedValueOnce({ data: { message: 'Logged in' } });
        mockAxios.get.mockResolvedValueOnce({ data: USER }).mockResolvedValueOnce({ data: { userName: 'A' } });
        userEvent.type(screen.getByLabelText('Email'), 'a@b.c');
        userEvent.type(screen.getByLabelText('Password'), 'Demo@1234');
        userEvent.click(screen.getByRole('button', { name: 'Log in' }));
        expect(await screen.findByText('profile page')).toBeInTheDocument();
        expect(mockAxios.post).toHaveBeenCalledWith('/api/user/login', { email: 'a@b.c', password: 'Demo@1234' });
        await waitFor(() => expect(localStorage.getItem('token')).toBeNull());
    });
});

describe('AuthorizRoute', () => {
    const renderWith = (role) =>
        render(
            <MemoryRouter initialEntries={['/admin']}>
                <AuthContext.Provider value={{ state: { user: { role } } }}>
                    <Routes>
                        <Route path="/admin" element={<AuthorizRoute permittedRoles={['admin', 'moderator']}><p>admin page</p></AuthorizRoute>} />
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
