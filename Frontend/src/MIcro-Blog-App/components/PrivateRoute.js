import { useContext } from 'react';
import { Navigate } from 'react-router-dom';
import AuthContext from '../context/AuthContext';

// While the session is being checked the layout shows its own loading state
export default function PrivateRoute({ children }) {
    const { session } = useContext(AuthContext);
    if (session === 'out') return <Navigate to="/login" replace />;
    return children;
}
