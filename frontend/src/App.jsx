import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import StudentDashboardPage from './pages/StudentDashboardPage';
import StudentSchedulePage from './pages/StudentSchedulePage';
import StudentEventDetailsPage from './pages/StudentEventDetailsPage';
import StudentRemindersPage from './pages/StudentRemindersPage';
import StudentProfilePage from './pages/StudentProfilePage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminEventsPage from './pages/AdminEventsPage';
import AdminEventFormPage from './pages/AdminEventFormPage';
import AdminEventDetailAssignmentsPage from './pages/AdminEventDetailAssignmentsPage';
import AdminVenuesPage from './pages/AdminVenuesPage';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="loading-state" role="status">
        Loading application...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'Admin' ? '/admin' : '/student'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Student Protected Routes */}
            <Route
              path="/student"
              element={
                <ProtectedRoute allowedRoles={['Student']}>
                  <StudentDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/schedule"
              element={
                <ProtectedRoute allowedRoles={['Student']}>
                  <StudentSchedulePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/events/:id"
              element={
                <ProtectedRoute allowedRoles={['Student']}>
                  <StudentEventDetailsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/reminders"
              element={
                <ProtectedRoute allowedRoles={['Student']}>
                  <StudentRemindersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/profile"
              element={
                <ProtectedRoute allowedRoles={['Student']}>
                  <StudentProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Admin / Coordinator Protected Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/events"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminEventsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/events/new"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminEventFormPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/events/:id"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminEventDetailAssignmentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/events/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminEventFormPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/venues"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminVenuesPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AuthProvider>
  );
}

