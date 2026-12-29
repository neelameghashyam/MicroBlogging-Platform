import { useContext } from 'react';
import { Navigate } from 'react-router-dom';
import AuthContext from '../context/AuthContext';

// Used inside PrivateRoute, so there is always a logged-in user here
export default function AuthorizedRoute({ permittedRoles, children }) {
    const { state } = useContext(AuthContext);
    return permittedRoles.includes(state.user?.role) ? children : <Navigate to="/forbidden" replace />;
}
