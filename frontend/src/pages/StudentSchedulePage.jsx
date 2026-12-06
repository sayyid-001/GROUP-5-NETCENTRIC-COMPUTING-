import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiRequest, { formatDateReadable, formatTimeShort } from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function StudentSchedulePage() {
  const [events, setEvents] = useState([]);
  const [filterTab, setFilterTab] = useState('upcoming');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');

  async function fetchMySchedule() {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/events/my');
      setEvents(data.events || []);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err.message || 'Unable to load your schedule.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchMySchedule();
  }, []);

  const filteredEvents = events.filter((ev) => {
    if (filterTab === 'upcoming' && !ev.is_upcoming) return false;
    if (filterTab === 'past' && (ev.is_upcoming || ev.status === 'Cancelled')) return false;
    if (filterTab === 'cancelled' && ev.status !== 'Cancelled') return false;

    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      const haystack = `${ev.title} ${ev.venue_name} ${ev.location} ${ev.project_title || ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Schedule</h1>
          <p className="page-subtitle">
            Only seminars and defenses assigned to your student account are shown here.
            {lastUpdated ? ` Last refreshed at ${lastUpdated}.` : ''}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={fetchMySchedule}
          disabled={loading}
        >
          {loading ? 'Refreshing...' : 'Refresh Schedule'}
        </button>
      </div>

      <section className="card" aria-label="Schedule filters">
        <div className="tab-group" role="tablist" aria-label="Filter events by time or status">
          {[
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'past', label: 'Past' },
            { id: 'cancelled', label: 'Cancelled' },
            { id: 'all', label: 'All Events' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filterTab === tab.id}
              className={`tab-btn ${filterTab === tab.id ? 'active' : ''}`}
              onClick={() => setFilterTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="form-group" style={{ marginBottom: 0, maxWidth: '360px' }}>
          <label htmlFor="schedule-search" className="form-label">
            Search My Events
          </label>
          <input
            id="schedule-search"
            type="search"
            className="form-input"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by title, venue, or project..."
          />
        </div>
      </section>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}{' '}
          <button type="button" className="btn btn-secondary btn-sm" onClick={fetchMySchedule}>
            Try Again
          </button>
        </div>
      )}

      {loading ? (
        <div className="card loading-state" role="status">
          Loading your assigned schedule...
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="card empty-state">
          <h2>No matching events found</h2>
          <p>
            {events.length === 0
              ? 'You have not been assigned to any seminar or defense yet.'
              : 'Try switching tabs or clearing your search text.'}
          </p>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Event</th>
                  <th scope="col">Type</th>
                  <th scope="col">Date &amp; Time</th>
                  <th scope="col">Venue</th>
                  <th scope="col">Status</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map((ev) => (
                  <tr key={ev.event_id}>
                    <td>
                      <strong>{ev.title}</strong>
                      {ev.project_title && (
                        <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                          Project: {ev.project_title}
                        </div>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={ev.event_type} />
                    </td>
                    <td>
                      <div>{formatDateReadable(ev.event_date)}</div>
                      <div style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>
                        {formatTimeShort(ev.start_time)} &ndash; {formatTimeShort(ev.end_time)}
                      </div>
                    </td>
                    <td>
                      <div>{ev.venue_name}</div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                        {ev.location}
                      </div>
                    </td>
                    <td>
                      <div className="btn-row">
                        <StatusBadge status={ev.status} />
                        {ev.is_approaching && <StatusBadge status="Approaching" />}
                      </div>
                    </td>
                    <td>
                      <Link
                        to={`/student/events/${ev.event_id}`}
                        className="btn btn-secondary btn-sm"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

