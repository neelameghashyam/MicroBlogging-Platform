import 'react-toastify/dist/ReactToastify.css';
import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/base.css';
import { lazy, Suspense, useContext } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import AuthContext from './context/AuthContext';
import useTheme from './hooks/useTheme';
import AuthorizedRoute from './components/AuthorizedRoute';
import PrivateRoute from './components/PrivateRoute';
import AppLayout from './components/layout/AppLayout';
import AllPosts from './pages/AllPosts';
import AllProfiles from './pages/AllProfiles';
import Dashboard from './pages/Dashboard';
import Forbidden from './pages/Forbidden';
import ForgotPassword from './pages/ForgotPassword';
import ListUsers from './pages/ListUsers';
import Login from './pages/Login';
import MyFeed from './pages/MyFeed';
import NewPassword from './pages/NewPassword';
import Person from './pages/Person';
import PostCreation from './pages/PostCreation';
import PostPage from './pages/PostPage';
import Profile from './pages/Profile';
import ProfileCreation from './pages/ProfileCreation';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';
import SavedPosts from './pages/SavedPosts';
import VerifyEmail from './pages/VerifyEmail';

// Only exists in development: production builds leave the file out completely
const UserSwitcher = import.meta.env.DEV ? lazy(() => import('./components/UserSwitcher')) : null;

function App() {
    const { state } = useContext(AuthContext);
    const { theme } = useTheme();

    return (
        <>
            <Routes>
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/new-password" element={<NewPassword />} />
                <Route path="/forbidden" element={<Forbidden />} />

                <Route element={<PrivateRoute><AppLayout /></PrivateRoute>}>
                    <Route path="/my-feed" element={<MyFeed />} />
                    <Route path="/allPosts" element={<AllPosts />} />
                    <Route path="/allProfiles" element={<AllProfiles />} />
                    <Route path="/people/:id" element={<Person />} />
                    <Route path="/post/:id" element={<PostPage />} />
                    <Route path="/saved" element={<SavedPosts />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/profile-creation" element={<ProfileCreation />} />
                    <Route path="/post-creation" element={<PostCreation />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/resetPassword" element={<ResetPassword />} />
                    <Route path="/listUsers" element={
                        <AuthorizedRoute permittedRoles={['admin', 'moderator']}>
                            <ListUsers />
                        </AuthorizedRoute>
                    } />
                </Route>

                <Route path="*" element={<Navigate to="/my-feed" replace />} />
            </Routes>

            <ToastContainer theme={theme} position="top-center" autoClose={3000} hideProgressBar />
            {UserSwitcher && <Suspense fallback={null}><UserSwitcher currentUserId={state.user?._id} /></Suspense>}
        </>
    );
}

export default App;
