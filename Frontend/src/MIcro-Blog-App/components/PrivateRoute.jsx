import { useContext } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import AuthContext from '../context/AuthContext';

// Pages people share links to. After logging in they open, instead of your profile.
const SHARED = /^\/(post|people)\//;

// While the session is being checked the layout shows its own loading state
export default function PrivateRoute({ children }) {
    const { session } = useContext(AuthContext);
    const { pathname } = useLocation();
    if (session === 'out') return <Navigate to="/login" replace state={SHARED.test(pathname) ? { from: pathname } : null} />;
    return children;
}
