import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import apiRequest, { formatDateReadable, formatTimeShort } from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function StudentEventDetailsPage() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadDetails() {
      setLoading(true);
      setError('');
      try {
        const data = await apiRequest(`/events/${id}`);
        setEvent(data.event);
        setAssignments(data.assignments || []);
      } catch (err) {
        setError(err.message || 'Unable to load event details.');
      } finally {
        setLoading(false);
      }
    }
    loadDetails();
  }, [id]);

  return (
    <div>
      <div style={{ marginBottom: '1rem' }}>
        <Link to="/student/schedule">&larr; Back to My Schedule</Link>
      </div>

      {loading ? (
        <div className="card loading-state" role="status">
          Loading event details...
        </div>
      ) : error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : (
        event && (
          <>
            {event.status === 'Cancelled' && (
              <div className="alert alert-error" role="alert">
                <strong>Event Cancelled:</strong> This event was cancelled. Please check your
                reminders or contact your coordinator for rescheduling updates.
              </div>
            )}

            <section className="card" aria-labelledby="event-detail-title">
              <div className="page-header" style={{ marginBottom: '1rem' }}>
                <div>
                  <h1 id="event-detail-title" className="page-title">
                    {event.title}
                  </h1>
                  <div className="btn-row" style={{ marginTop: '0.4rem' }}>
                    <StatusBadge status={event.event_type} />
                    <StatusBadge status={event.status} />
                  </div>
                </div>
              </div>

              <dl className="detail-grid" style={{ marginBottom: '1.25rem' }}>
                <div className="detail-item">
                  <dt>Date</dt>
                  <dd>{formatDateReadable(event.event_date)}</dd>
                </div>
                <div className="detail-item">
                  <dt>Time</dt>
                  <dd>
                    {formatTimeShort(event.start_time)} &ndash; {formatTimeShort(event.end_time)}
                  </dd>
                </div>
                <div className="detail-item">
                  <dt>Venue</dt>
                  <dd>{event.venue_name}</dd>
                </div>
                <div className="detail-item">
                  <dt>Location</dt>
                  <dd>{event.location}</dd>
                </div>
                <div className="detail-item">
                  <dt>Coordinator</dt>
                  <dd>{event.created_by_name}</dd>
                </div>
              </dl>

              <h2>Description &amp; Instructions</h2>
              <p style={{ marginBottom: 0 }}>
                {event.description || 'No additional description provided.'}
              </p>
            </section>

            <section className="card" aria-labelledby="group-members-heading">
              <h2 id="group-members-heading">Assigned Presenters / Project Group</h2>
              {assignments.length === 0 ? (
                <p>No presenters listed.</p>
              ) : (
                <ul style={{ paddingLeft: '1.25rem', margin: 0 }}>
                  {assignments.map((a) => (
                    <li key={a.assignment_id} style={{ marginBottom: '0.35rem' }}>
                      <strong>{a.full_name}</strong>
                      {a.is_current_student ? ' (You)' : ''}
                      {a.project_title ? ` — Project: ${a.project_title}` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )
      )}
    </div>
  );
}

