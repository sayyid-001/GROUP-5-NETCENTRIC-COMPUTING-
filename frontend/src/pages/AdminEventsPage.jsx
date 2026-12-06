import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiRequest, { formatDateReadable, formatTimeShort } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';

export default function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [venues, setVenues] = useState([]);
  const [students, setStudents] = useState([]);

  const [filters, setFilters] = useState({
    search: '',
    date: '',
    type: '',
    venueId: '',
    studentId: '',
    status: '',
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  async function loadMetadata() {
    try {
      const [venueData, studentData] = await Promise.all([
        apiRequest('/venues'),
        apiRequest('/students'),
      ]);
      setVenues(venueData.venues || []);
      setStudents(studentData.students || []);
    } catch {
      // Event table error state will surface API issues
    }
  }

  async function loadEvents(activeFilters = filters) {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (activeFilters.search.trim()) params.set('search', activeFilters.search.trim());
      if (activeFilters.date) params.set('date', activeFilters.date);
      if (activeFilters.type) params.set('type', activeFilters.type);
      if (activeFilters.venueId) params.set('venueId', activeFilters.venueId);
      if (activeFilters.studentId) params.set('studentId', activeFilters.studentId);
      if (activeFilters.status) params.set('status', activeFilters.status);

      const query = params.toString();
      const data = await apiRequest(`/events${query ? `?${query}` : ''}`);
      setEvents(data.events || []);
    } catch (err) {
      setError(err.message || 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMetadata();
    loadEvents();
  }, []);

  function handleFilterSubmit(e) {
    e.preventDefault();
    loadEvents(filters);
  }

  function handleResetFilters() {
    const empty = { search: '', date: '', type: '', venueId: '', studentId: '', status: '' };
    setFilters(empty);
    loadEvents(empty);
  }

  async function confirmCancelEvent() {
    if (!cancelTarget) return;
    setCancelling(true);
    setError('');
    setFeedback('');
    try {
      const data = await apiRequest(`/events/${cancelTarget.event_id}/cancel`, {
        method: 'PATCH',
      });
      setFeedback(data.message || 'Event cancelled.');
      setCancelTarget(null);
      await loadEvents(filters);
    } catch (err) {
      setError(err.message || 'Failed to cancel event.');
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Manage Events</h1>
          <p className="page-subtitle">
            Search, filter, edit, assign students, or cancel seminars and defenses.
          </p>
        </div>
        <Link to="/admin/events/new" className="btn btn-primary">
          + Create New Event
        </Link>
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

      <section className="card" aria-labelledby="filter-events-heading">
        <h2 id="filter-events-heading">Search &amp; Filter Events</h2>
        <form onSubmit={handleFilterSubmit} className="filter-bar">
          <div>
            <label htmlFor="filter-search" className="form-label">
              Keyword
            </label>
            <input
              id="filter-search"
              type="search"
              className="form-input"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              placeholder="Title or venue..."
            />
          </div>

          <div>
            <label htmlFor="filter-date" className="form-label">
              Date
            </label>
            <input
              id="filter-date"
              type="date"
              className="form-input"
              value={filters.date}
              onChange={(e) => setFilters((p) => ({ ...p, date: e.target.value }))}
            />
          </div>

          <div>
            <label htmlFor="filter-type" className="form-label">
              Type
            </label>
            <select
              id="filter-type"
              className="form-select"
              value={filters.type}
              onChange={(e) => setFilters((p) => ({ ...p, type: e.target.value }))}
            >
              <option value="">All Types</option>
              <option value="Seminar">Seminar</option>
              <option value="Defense">Defense</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-venue" className="form-label">
              Venue
            </label>
            <select
              id="filter-venue"
              className="form-select"
              value={filters.venueId}
              onChange={(e) => setFilters((p) => ({ ...p, venueId: e.target.value }))}
            >
              <option value="">All Venues</option>
              {venues.map((v) => (
                <option key={v.venue_id} value={v.venue_id}>
                  {v.venue_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-student" className="form-label">
              Student
            </label>
            <select
              id="filter-student"
              className="form-select"
              value={filters.studentId}
              onChange={(e) => setFilters((p) => ({ ...p, studentId: e.target.value }))}
            >
              <option value="">All Students</option>
              {students.map((s) => (
                <option key={s.user_id} value={s.user_id}>
                  {s.full_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-status" className="form-label">
              Status
            </label>
            <select
              id="filter-status"
              className="form-select"
              value={filters.status}
              onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
            >
              <option value="">All Statuses</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              Apply Filters
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={loading}
              onClick={handleResetFilters}
            >
              Reset
            </button>
          </div>
        </form>
      </section>

      {loading ? (
        <div className="card loading-state" role="status">
          Loading events...
        </div>
      ) : events.length === 0 ? (
        <div className="card empty-state">
          <h2>No events match your criteria</h2>
          <p>Try clearing filters or create a new event.</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Title</th>
                  <th scope="col">Type</th>
                  <th scope="col">Date &amp; Time</th>
                  <th scope="col">Venue</th>
                  <th scope="col">Assigned</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.event_id}>
                    <td>
                      <strong>{ev.title}</strong>
                      {ev.assigned_student_names && (
                        <div style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>
                          {ev.assigned_student_names}
                        </div>
                      )}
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
                      <StatusBadge status={ev.status} />
                    </td>
                    <td>
                      <div className="btn-row">
                        <Link
                          to={`/admin/events/${ev.event_id}`}
                          className="btn btn-secondary btn-sm"
                        >
                          Assign / View
                        </Link>
                        <Link
                          to={`/admin/events/${ev.event_id}/edit`}
                          className="btn btn-secondary btn-sm"
                        >
                          Edit
                        </Link>
                        {ev.status === 'Scheduled' && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setCancelTarget(ev)}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Scheduled Event"
        message={
          cancelTarget
            ? `Are you sure you want to cancel "${cancelTarget.title}"? The record will remain in history with Cancelled status and assigned students will be notified.`
            : ''
        }
        confirmText="Yes, Cancel Event"
        busy={cancelling}
        onConfirm={confirmCancelEvent}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}

