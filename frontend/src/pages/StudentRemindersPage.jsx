import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiRequest, { formatDateReadable, formatTimeShort } from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function StudentRemindersPage() {
  const [reminders, setReminders] = useState([]);
  const [windowHours, setWindowHours] = useState(24);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  async function loadReminders() {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/reminders/my?ackDisplay=true');
      setReminders(data.reminders || []);
      setWindowHours(data.reminderWindowHours || 24);
    } catch (err) {
      setError(err.message || 'Unable to load reminders.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReminders();
  }, []);

  async function handleMarkRead(reminderId) {
    setBusyId(reminderId);
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/reminders/${reminderId}/read`, { method: 'PATCH' });
      setReminders((prev) =>
        prev.map((r) => (r.reminder_id === reminderId ? { ...r, status: 'Read' } : r))
      );
      setFeedback('Reminder marked as read.');
    } catch (err) {
      setError(err.message || 'Failed to update reminder.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAllRead() {
    setBusyId('all');
    setError('');
    setFeedback('');
    try {
      await apiRequest('/reminders/read-all', { method: 'PATCH' });
      setReminders((prev) => prev.map((r) => ({ ...r, status: 'Read' })));
      setFeedback('All reminders marked as read.');
    } catch (err) {
      setError(err.message || 'Failed to mark all reminders as read.');
    } finally {
      setBusyId(null);
    }
  }

  const filteredReminders =
    statusFilter === 'All'
      ? reminders
      : reminders.filter((r) => r.status === statusFilter);

  const hasUnread = reminders.some((r) => r.status !== 'Read');

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reminders &amp; Notices</h1>
          <p className="page-subtitle">
            Automated in-app reminders are generated for events starting within {windowHours} hours,
            plus schedule updates and cancellations.
          </p>
        </div>
        {hasUnread && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={busyId === 'all'}
            onClick={handleMarkAllRead}
          >
            {busyId === 'all' ? 'Updating...' : 'Mark All as Read'}
          </button>
        )}
      </div>

      {feedback && (
        <div className="alert alert-success" role="status">
          {feedback}
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="card" aria-label="Filter reminders by status">
        <div className="tab-group" role="tablist">
          {['All', 'Pending', 'Displayed', 'Read'].map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab}
              className={`tab-btn ${statusFilter === tab ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
      </section>

      {loading ? (
        <div className="card loading-state" role="status">
          Loading your reminders...
        </div>
      ) : filteredReminders.length === 0 ? (
        <div className="card empty-state">
          <h2>No reminders to show</h2>
          <p>Reminders appear automatically when an assigned event is approaching or updated.</p>
        </div>
      ) : (
        <div>
          {filteredReminders.map((r) => (
            <article key={r.reminder_id} className="card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '1rem',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: '1 1 320px' }}>
                  <div className="btn-row" style={{ marginBottom: '0.5rem' }}>
                    <StatusBadge status={r.status} />
                    <StatusBadge status={r.event_type} />
                    <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                      Notice Date: {formatDateReadable(r.reminder_date)}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 0.45rem', fontWeight: 600 }}>{r.message}</p>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>
                    Event: <Link to={`/student/events/${r.event_id}`}>{r.event_title}</Link> &mdash;{' '}
                    {formatDateReadable(r.event_date)} ({formatTimeShort(r.start_time)} &ndash;{' '}
                    {formatTimeShort(r.end_time)}) at {r.venue_name}
                  </p>
                </div>

                {r.status !== 'Read' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busyId === r.reminder_id}
                    onClick={() => handleMarkRead(r.reminder_id)}
                  >
                    {busyId === r.reminder_id ? 'Saving...' : 'Mark as Read'}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

