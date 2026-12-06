import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiRequest, { formatDateReadable, formatTimeShort } from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function AdminDashboardPage() {
  const [counts, setCounts] = useState(null);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/admin/dashboard');
      setCounts(data.counts);
      setUpcomingEvents(data.upcomingEvents || []);
    } catch (err) {
      setError(err.message || 'Unable to load coordinator dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Coordinator Dashboard</h1>
          <p className="page-subtitle">
            Monitor seminars, project defenses, venues, and assigned students.
          </p>
        </div>
        <div className="btn-row">
          <Link to="/admin/events/new" className="btn btn-primary">
            + Create Event
          </Link>
          <Link to="/admin/events" className="btn btn-secondary">
            Manage Events
          </Link>
          <Link to="/admin/venues" className="btn btn-secondary">
            Manage Venues
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}{' '}
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadDashboard}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="card loading-state" role="status">
          Loading dashboard summary...
        </div>
      ) : (
        counts && (
          <>
            <section className="stats-grid" aria-label="Coordinator statistics">
              <div className="stat-card">
                <p className="stat-label">Total Events</p>
                <p className="stat-value">{counts.totalEvents}</p>
              </div>
              <div className="stat-card">
                <p className="stat-label">Upcoming Events</p>
                <p className="stat-value">{counts.upcomingEvents}</p>
              </div>
              <div className="stat-card">
                <p className="stat-label">Venues ({counts.availableVenues} Available)</p>
                <p className="stat-value">{counts.totalVenues}</p>
              </div>
              <div className="stat-card">
                <p className="stat-label">Assigned Students</p>
                <p className="stat-value">
                  {counts.assignedStudents} / {counts.totalStudents}
                </p>
              </div>
            </section>

            <section className="card" aria-labelledby="upcoming-admin-heading">
              <div className="page-header" style={{ marginBottom: '0.75rem' }}>
                <h2 id="upcoming-admin-heading" style={{ marginBottom: 0 }}>
                  Next Upcoming Scheduled Events
                </h2>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={loadDashboard}
                >
                  Refresh Counts
                </button>
              </div>

              {upcomingEvents.length === 0 ? (
                <div className="empty-state">
                  <p>No upcoming scheduled events found.</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Title</th>
                        <th scope="col">Type</th>
                        <th scope="col">Date &amp; Time</th>
                        <th scope="col">Venue</th>
                        <th scope="col">Assigned Students</th>
                        <th scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {upcomingEvents.map((ev) => (
                        <tr key={ev.event_id}>
                          <td>
                            <strong>{ev.title}</strong>
                          </td>
                          <td>
                            <StatusBadge status={ev.event_type} />
                          </td>
                          <td>
                            <div>{formatDateReadable(ev.event_date)}</div>
                            <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                              {formatTimeShort(ev.start_time)} &ndash; {formatTimeShort(ev.end_time)}
                            </div>
                          </td>
                          <td>{ev.venue_name}</td>
                          <td>{ev.assigned_count}</td>
                          <td>
                            <div className="btn-row">
                              <Link
                                to={`/admin/events/${ev.event_id}`}
                                className="btn btn-secondary btn-sm"
                              >
                                Details &amp; Assign
                              </Link>
                              <Link
                                to={`/admin/events/${ev.event_id}/edit`}
                                className="btn btn-secondary btn-sm"
                              >
                                Edit
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )
      )}
    </div>
  );
}

