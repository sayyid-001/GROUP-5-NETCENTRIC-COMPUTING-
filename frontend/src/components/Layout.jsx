import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const homePath = user ? (user.role === 'Admin' ? '/admin' : '/student') : '/login';

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="site-header">
        <div className="header-inner">
          <div className="brand-area">
            <Link className="brand-title" to={homePath}>
              Seminar &amp; Defense Scheduler
            </Link>
            {user && <span className="role-pill">{user.role}</span>}
          </div>

          {user && (
            <>
              <button
                type="button"
                className="menu-toggle"
                aria-expanded={menuOpen}
                aria-controls="primary-navigation"
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                {menuOpen ? 'Close Menu' : 'Menu'}
              </button>

              <nav
                id="primary-navigation"
                aria-label="Main navigation"
                className={`main-nav ${menuOpen ? 'open' : ''}`}
              >
                {user.role === 'Student' ? (
                  <>
                    <NavLink
                      to="/student"
                      end
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMenuOpen(false)}
                    >
                      Dashboard
                    </NavLink>
                    <NavLink
                      to="/student/schedule"
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMenuOpen(false)}
                    >
                      My Schedule
                    </NavLink>
                    <NavLink
                      to="/student/reminders"
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMenuOpen(false)}
                    >
                      Reminders
                    </NavLink>
                    <NavLink
                      to="/student/profile"
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMenuOpen(false)}
                    >
                      Profile
                    </NavLink>
                  </>
                ) : (
                  <>
                    <NavLink
                      to="/admin"
                      end
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMenuOpen(false)}
                    >
                      Dashboard
                    </NavLink>
                    <NavLink
                      to="/admin/events"
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMenuOpen(false)}
                    >
                      Manage Events
                    </NavLink>
                    <NavLink
                      to="/admin/events/new"
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMenuOpen(false)}
                    >
                      Create Event
                    </NavLink>
                    <NavLink
                      to="/admin/venues"
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMenuOpen(false)}
                    >
                      Manage Venues
                    </NavLink>
                  </>
                )}

                <button type="button" className="nav-logout-btn" onClick={handleLogout}>
                  Sign Out
                </button>
              </nav>
            </>
          )}
        </div>
      </header>

      <main id="main-content" className="main-content" tabIndex={-1}>
        {children}
      </main>

      <footer className="site-footer">
        CSC4306 Net-Centric Computing &mdash; University Seminar and Defense Scheduler
      </footer>
    </div>
  );
}

