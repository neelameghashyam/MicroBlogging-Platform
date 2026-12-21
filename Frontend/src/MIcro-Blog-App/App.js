import 'bootstrap/dist/css/bootstrap.min.css';
import 'react-toastify/dist/ReactToastify.css';
import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/base.css';
import { useContext } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import AuthContext from './context/AuthContext';
import AuthorizRoute from './components/AuthorizeRoute';
import PrivateRoute from './components/PrivateRoute';
import UserSwitcher from './components/UserSwitcher';
import AppLayout from './components/layout/AppLayout';
import AllPosts from './pages/AllPosts';
import AllProfiles from './pages/AllProfiles';
import Dashboard from './pages/Dashboard';
import Forbidden from './pages/Forbidden';
import ListUsers from './pages/ListUsers';
import Login from './pages/Login';
import MyFeed from './pages/MyFeed';
import PostCreation from './pages/PostCreation';
import Profile from './pages/Profile';
import ProfileCreation from './pages/ProfileCreation';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';

function App() {
    const { state } = useContext(AuthContext);

    return (
        <>
            <Routes>
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/forbidden" element={<Forbidden />} />

                <Route element={<PrivateRoute><AppLayout /></PrivateRoute>}>
                    <Route path="/my-feed" element={<MyFeed />} />
                    <Route path="/allPosts" element={<AllPosts />} />
                    <Route path="/allProfiles" element={<AllProfiles />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/profile-creation" element={<ProfileCreation />} />
                    <Route path="/post-creation" element={<PostCreation />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/resetPassword" element={<ResetPassword />} />
                    <Route path="/listUsers" element={
                        <AuthorizRoute permittedRoles={['admin', 'moderator']}>
                            <ListUsers />
                        </AuthorizRoute>
                    } />
                </Route>

                <Route path="*" element={<Navigate to="/my-feed" replace />} />
            </Routes>

            <ToastContainer position="top-center" autoClose={3000} hideProgressBar />
            {process.env.NODE_ENV === 'development' && <UserSwitcher currentUserId={state.user?._id} />}
        </>
    );
}

export default App;
