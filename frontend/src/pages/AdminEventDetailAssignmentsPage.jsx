import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import apiRequest, { formatDateReadable, formatTimeShort } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';

export default function AdminEventDetailAssignmentsPage() {
  const { id } = useParams();

  const [event, setEvent] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [students, setStudents] = useState([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [projectTitle, setProjectTitle] = useState('');

  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);

  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  async function loadEventAndAssignments() {
    setLoading(true);
    setError('');
    try {
      const [eventData, studentData] = await Promise.all([
        apiRequest(`/events/${id}`),
        apiRequest('/students'),
      ]);
      setEvent(eventData.event);
      setAssignments(eventData.assignments || []);
      setStudents(studentData.students || []);
    } catch (err) {
      setError(err.message || 'Unable to load event details.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEventAndAssignments();
  }, [id]);

  async function handleSearchStudents(e) {
    e.preventDefault();
    setSearching(true);
    try {
      const q = encodeURIComponent(studentSearch.trim());
      const data = await apiRequest(`/students${q ? `?search=${q}` : ''}`);
      setStudents(data.students || []);
    } catch (err) {
      setError(err.message || 'Failed to search students.');
    } finally {
      setSearching(false);
    }
  }

  function toggleStudent(studentId) {
    setSelectedIds((prev) =>
      prev.includes(studentId) ? prev.filter((item) => item !== studentId) : [...prev, studentId]
    );
  }

  async function handleAssignStudents(e) {
    e.preventDefault();
    setError('');
    setFeedback('');

    if (selectedIds.length === 0) {
      setError('Please select at least one student to assign.');
      return;
    }

    setAssigning(true);
    try {
      const data = await apiRequest(`/events/${id}/assignments`, {
        method: 'POST',
        body: {
          studentIds: selectedIds,
          projectTitle: projectTitle.trim() || null,
        },
      });
      setAssignments(data.assignments || []);
      setSelectedIds([]);
      setProjectTitle('');
      setFeedback(data.message || 'Students assigned successfully.');
    } catch (err) {
      setError(err.message || 'Unable to assign selected students.');
    } finally {
      setAssigning(false);
    }
  }

  async function confirmRemoveAssignment() {
    if (!removeTarget) return;
    setRemoving(true);
    setError('');
    setFeedback('');
    try {
      const data = await apiRequest(`/events/${id}/assignments/${removeTarget.assignment_id}`, {
        method: 'DELETE',
      });
      setAssignments((prev) =>
        prev.filter((a) => a.assignment_id !== removeTarget.assignment_id)
      );
      setFeedback(data.message || 'Assignment removed.');
      setRemoveTarget(null);
    } catch (err) {
      setError(err.message || 'Unable to remove assignment.');
      setRemoveTarget(null);
    } finally {
      setRemoving(false);
    }
  }

  const assignedStudentIdSet = new Set(assignments.map((a) => a.student_id));

  return (
    <div>
      <div style={{ marginBottom: '1rem' }}>
        <Link to="/admin/events">&larr; Back to Manage Events</Link>
      </div>

      {loading ? (
        <div className="card loading-state" role="status">
          Loading event and student assignments...
        </div>
      ) : (
        <>
          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {feedback && (
            <div className="alert alert-success" role="status">
              {feedback}
            </div>
          )}

          {event && (
            <section className="card" aria-labelledby="admin-event-title">
              <div className="page-header" style={{ marginBottom: '1rem' }}>
                <div>
                  <h1 id="admin-event-title" className="page-title">
                    {event.title}
                  </h1>
                  <div className="btn-row" style={{ marginTop: '0.4rem' }}>
                    <StatusBadge status={event.event_type} />
                    <StatusBadge status={event.status} />
                  </div>
                </div>
                <Link to={`/admin/events/${event.event_id}/edit`} className="btn btn-secondary">
                  Edit Event Details
                </Link>
              </div>

              <dl className="detail-grid" style={{ marginBottom: '1rem' }}>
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
                  <dd>
                    {event.venue_name} ({event.location})
                  </dd>
                </div>
                <div className="detail-item">
                  <dt>Created By</dt>
                  <dd>{event.created_by_name}</dd>
                </div>
              </dl>

              <p style={{ marginBottom: 0 }}>
                <strong>Description:</strong> {event.description || 'No description provided.'}
              </p>
            </section>
          )}

          <div className="card-grid">
            <section className="card" aria-labelledby="assigned-list-heading">
              <h2 id="assigned-list-heading">
                Assigned Students ({assignments.length})
              </h2>
              {assignments.length === 0 ? (
                <div className="empty-state">
                  <p>No students are assigned to this event yet.</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Student</th>
                        <th scope="col">Project Title</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assignments.map((a) => (
                        <tr key={a.assignment_id}>
                          <td>
                            <strong>{a.full_name}</strong>
                            <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                              {a.email}
                            </div>
                          </td>
                          <td>{a.project_title || '—'}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => setRemoveTarget(a)}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="card" aria-labelledby="assign-search-heading">
              <h2 id="assign-search-heading">Student Search &amp; Group Assignment</h2>

              {event?.status === 'Cancelled' ? (
                <div className="alert alert-warning">
                  This event is cancelled. New students cannot be assigned to a cancelled event.
                </div>
              ) : (
                <>
                  <form onSubmit={handleSearchStudents} className="btn-row" style={{ marginBottom: '1rem' }}>
                    <div style={{ flex: '1 1 200px' }}>
                      <label htmlFor="assign-student-search" className="form-label">
                        Search Students by Name or Email
                      </label>
                      <input
                        id="assign-student-search"
                        type="search"
                        className="form-input"
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        placeholder="e.g., Ibrahim or @student..."
                      />
                    </div>
                    <button
                      type="submit"
                      className="btn btn-secondary"
                      style={{ alignSelf: 'flex-end' }}
                      disabled={searching}
                    >
                      {searching ? 'Searching...' : 'Search'}
                    </button>
                  </form>

                  <form onSubmit={handleAssignStudents}>
                    <div className="form-group">
                      <label htmlFor="assign-project-title" className="form-label">
                        Project / Defense Title (Optional for Group)
                      </label>
                      <input
                        id="assign-project-title"
                        type="text"
                        className="form-input"
                        value={projectTitle}
                        onChange={(e) => setProjectTitle(e.target.value)}
                        placeholder="Applies to selected students..."
                      />
                    </div>

                    <div
                      className="student-select-list"
                      role="group"
                      aria-label="Available students"
                      style={{ marginBottom: '0.85rem' }}
                    >
                      {students.length === 0 ? (
                        <p style={{ padding: '0.75rem', margin: 0 }}>No students found.</p>
                      ) : (
                        students.map((s) => {
                          const alreadyAssigned = assignedStudentIdSet.has(s.user_id);
                          return (
                            <label key={s.user_id} className="student-select-item">
                              <input
                                type="checkbox"
                                disabled={alreadyAssigned}
                                checked={selectedIds.includes(s.user_id)}
                                onChange={() => toggleStudent(s.user_id)}
                              />
                              <span>
                                <strong>{s.full_name}</strong> ({s.email})
                                {alreadyAssigned && ' — Already assigned'}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>

                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={assigning || selectedIds.length === 0}
                    >
                      {assigning
                        ? 'Assigning...'
                        : `Assign Selected (${selectedIds.length})`}
                    </button>
                  </form>
                </>
              )}
            </section>
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove Student Assignment"
        message={
          removeTarget
            ? `Remove ${removeTarget.full_name} from this event?`
            : ''
        }
        confirmText="Yes, Remove"
        busy={removing}
        onConfirm={confirmRemoveAssignment}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}

