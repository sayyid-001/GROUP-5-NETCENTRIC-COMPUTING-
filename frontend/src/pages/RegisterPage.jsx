import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { user, registerStudent } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.role === 'Admin' ? '/admin' : '/student'} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim()) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await registerStudent(fullName.trim(), email.trim(), password);
      navigate('/student', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-wrapper">
      <section className="card" aria-labelledby="register-heading">
        <h1 id="register-heading" className="page-title">
          Student Registration
        </h1>
        <p className="page-subtitle" style={{ marginBottom: '1rem' }}>
          Create a student account to view your assigned seminars and defenses.
        </p>

        <div className="alert alert-info">
          Public registration creates <strong>Student</strong> accounts only. Coordinator accounts are
          managed by department administration.
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="reg-name" className="form-label">
              Full Name <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              id="reg-name"
              type="text"
              className="form-input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-email" className="form-label">
              University Email <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              id="reg-email"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-password" className="form-label">
              Password <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              id="reg-password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
            <p className="form-hint">Minimum 8 characters.</p>
          </div>

          <div className="form-group">
            <label htmlFor="reg-confirm-password" className="form-label">
              Confirm Password <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              id="reg-confirm-password"
              type="password"
              className="form-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%' }}>
            {submitting ? 'Creating Account...' : 'Create Student Account'}
          </button>
        </form>

        <p style={{ marginTop: '1.25rem', marginBottom: 0, textAlign: 'center' }}>
          Already have an account? <Link to="/login">Sign In</Link>
        </p>
      </section>
    </div>
  );
}

