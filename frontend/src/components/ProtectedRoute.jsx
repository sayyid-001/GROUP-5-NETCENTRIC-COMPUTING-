import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Protects routes on the frontend by authentication status and user role.
 * Note: Backend API routes independently verify session and role on every request.
 */
export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-state" role="status" aria-live="polite">
        Checking your session, please wait...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const homeRoute = user.role === 'Admin' ? '/admin' : '/student';
    return <Navigate to={homeRoute} replace />;
  }

  return children;
}

