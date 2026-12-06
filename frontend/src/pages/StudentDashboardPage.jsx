import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import apiRequest, { formatDateReadable, formatTimeShort } from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [reminderWindowHours, setReminderWindowHours] = useState(24);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const [eventsData, remindersData] = await Promise.all([
        apiRequest('/events/my'),
        apiRequest('/reminders/my'),
      ]);
      setEvents(eventsData.events || []);
      setReminderWindowHours(eventsData.reminderWindowHours || 24);
      setReminders(remindersData.reminders || []);
    } catch (err) {
      setError(err.message || 'Failed to load your dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const upcomingEvents = events.filter((ev) => ev.is_upcoming);
  const approachingEvents = upcomingEvents.filter((ev) => ev.is_approaching);
  const cancelledEvents = events.filter((ev) => ev.status === 'Cancelled');
  const unreadReminders = reminders.filter((r) => r.status !== 'Read');

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, {user?.fullName}</h1>
          <p className="page-subtitle">
            View your upcoming seminars, project defenses, and reminder notices.
          </p>
        </div>
        <div className="btn-row">
          <Link to="/student/schedule" className="btn btn-primary">
            View Full Schedule
          </Link>
          <Link to="/student/reminders" className="btn btn-secondary">
            Reminders ({unreadReminders.length} Unread)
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
        <div className="loading-state" role="status">
          Loading your dashboard...
        </div>
      ) : (
        <>
          {approachingEvents.length > 0 && (
            <section className="alert alert-warning" aria-labelledby="approaching-heading">
              <h2 id="approaching-heading" style={{ color: 'inherit', marginBottom: '0.35rem' }}>
                Upcoming Event Notice (Next {reminderWindowHours} Hours)
              </h2>
              <p style={{ margin: '0 0 0.5rem' }}>
                You have <strong>{approachingEvents.length}</strong> assigned{' '}
                {approachingEvents.length === 1 ? 'event' : 'events'} starting soon:
              </p>
              <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
                {approachingEvents.map((ev) => (
                  <li key={ev.event_id}>
                    <Link to={`/student/events/${ev.event_id}`}>
                      <strong>{ev.title}</strong>
                    </Link>{' '}
                    &mdash; {formatDateReadable(ev.event_date)} at {formatTimeShort(ev.start_time)}{' '}
                    in {ev.venue_name}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-label="Summary counts" className="stats-grid">
            <div className="stat-card">
              <p className="stat-label">Upcoming Events</p>
              <p className="stat-value">{upcomingEvents.length}</p>
            </div>
            <div className="stat-card">
              <p className="stat-label">Total Assigned</p>
              <p className="stat-value">{events.length}</p>
            </div>
            <div className="stat-card">
              <p className="stat-label">Unread Notices</p>
              <p className="stat-value">{unreadReminders.length}</p>
            </div>
            <div className="stat-card">
              <p className="stat-label">Cancelled Events</p>
              <p className="stat-value">{cancelledEvents.length}</p>
            </div>
          </section>

          <div className="card-grid">
            <section className="card" aria-labelledby="next-events-heading">
              <h2 id="next-events-heading">Your Upcoming Events</h2>
              {upcomingEvents.length === 0 ? (
                <div className="empty-state">
                  <p>No upcoming seminars or defenses are currently scheduled for you.</p>
                </div>
              ) : (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  {upcomingEvents.slice(0, 4).map((ev) => (
                    <li
                      key={ev.event_id}
                      style={{
                        padding: '0.75rem 0',
                        borderBottom: '1px solid var(--color-border)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <Link to={`/student/events/${ev.event_id}`}>
                          <strong>{ev.title}</strong>
                        </Link>
                        <div className="btn-row">
                          <StatusBadge status={ev.event_type} />
                          {ev.is_approaching && <StatusBadge status="Approaching" />}
                        </div>
                      </div>
                      <p style={{ margin: '0.3rem 0 0', fontSize: '0.92rem', color: 'var(--color-text-muted)' }}>
                        {formatDateReadable(ev.event_date)} | {formatTimeShort(ev.start_time)} &ndash;{' '}
                        {formatTimeShort(ev.end_time)} | {ev.venue_name}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card" aria-labelledby="recent-notices-heading">
              <h2 id="recent-notices-heading">Recent Reminders &amp; Notices</h2>
              {reminders.length === 0 ? (
                <div className="empty-state">
                  <p>You have no reminder notices yet.</p>
                </div>
              ) : (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  {reminders.slice(0, 4).map((r) => (
                    <li
                      key={r.reminder_id}
                      style={{
                        padding: '0.75rem 0',
                        borderBottom: '1px solid var(--color-border)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center' }}>
                        <StatusBadge status={r.status} />
                        <span style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>
                          {formatDateReadable(r.reminder_date)}
                        </span>
                      </div>
                      <p style={{ margin: '0.4rem 0 0', fontSize: '0.93rem' }}>{r.message}</p>
                    </li>
                  ))}
                </ul>
              )}
              <div style={{ marginTop: '0.85rem' }}>
                <Link to="/student/reminders">Manage all reminders</Link>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

