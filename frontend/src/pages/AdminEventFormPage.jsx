import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import apiRequest, { formatDateReadable, formatTimeShort } from '../services/api';

export default function AdminEventFormPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

  const [venues, setVenues] = useState([]);
  const [students, setStudents] = useState([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [projectTitle, setProjectTitle] = useState('');

  const [form, setForm] = useState({
    title: '',
    eventType: 'Seminar',
    eventDate: '',
    startTime: '',
    endTime: '',
    venueId: '',
    description: '',
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checkingConflicts, setCheckingConflicts] = useState(false);
  const [conflictReport, setConflictReport] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadInitialData() {
      setLoading(true);
      setError('');
      try {
        const requests = [apiRequest('/venues')];
        if (!isEditMode) {
          requests.push(apiRequest('/students'));
        } else {
          requests.push(apiRequest(`/events/${id}`));
        }

        const results = await Promise.all(requests);
        setVenues(results[0].venues || []);

        if (!isEditMode) {
          setStudents(results[1].students || []);
        } else {
          const ev = results[1].event;
          setForm({
            title: ev.title || '',
            eventType: ev.event_type || 'Seminar',
            eventDate: ev.event_date || '',
            startTime: formatTimeShort(ev.start_time),
            endTime: formatTimeShort(ev.end_time),
            venueId: String(ev.venue_id || ''),
            description: ev.description || '',
          });
        }
      } catch (err) {
        setError(err.message || 'Unable to load form data.');
      } finally {
        setLoading(false);
      }
    }
    loadInitialData();
  }, [id, isEditMode]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setConflictReport(null);
  }

  function validateForm() {
    if (form.title.trim().length < 3) {
      return 'Event title must be at least 3 characters.';
    }
    if (!form.eventDate || !form.startTime || !form.endTime || !form.venueId) {
      return 'Please complete Date, Start Time, End Time, and Venue.';
    }
    if (form.endTime <= form.startTime) {
      return 'End time must be later than start time.';
    }
    return '';
  }

  async function handleCheckConflicts() {
    setError('');
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setCheckingConflicts(true);
    try {
      const data = await apiRequest('/events/check-conflicts', {
        method: 'POST',
        body: {
          venueId: Number(form.venueId),
          eventDate: form.eventDate,
          startTime: form.startTime,
          endTime: form.endTime,
          excludeEventId: isEditMode ? Number(id) : undefined,
        },
      });
      setConflictReport(data);
    } catch (err) {
      setError(err.message || 'Could not check conflicts.');
    } finally {
      setCheckingConflicts(false);
    }
  }

  function toggleStudent(studentId) {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((item) => item !== studentId) : [...prev, studentId]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      if (isEditMode) {
        await apiRequest(`/events/${id}`, {
          method: 'PATCH',
          body: {
            title: form.title.trim(),
            eventType: form.eventType,
            eventDate: form.eventDate,
            startTime: form.startTime,
            endTime: form.endTime,
            venueId: Number(form.venueId),
            description: form.description,
          },
        });
        navigate(`/admin/events/${id}`);
      } else {
        const created = await apiRequest('/events', {
          method: 'POST',
          body: {
            title: form.title.trim(),
            eventType: form.eventType,
            eventDate: form.eventDate,
            startTime: form.startTime,
            endTime: form.endTime,
            venueId: Number(form.venueId),
            description: form.description,
            studentIds: selectedStudentIds,
            projectTitle: projectTitle.trim() || null,
          },
        });
        navigate(`/admin/events/${created.event.event_id}`);
      }
    } catch (err) {
      setError(err.message || 'Unable to save event.');
      if (err.data && err.data.conflicts) {
        setConflictReport({
          hasConflict: true,
          conflicts: err.data.conflicts,
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  const filteredStudents = students.filter((s) => {
    if (!studentSearch.trim()) return true;
    const q = studentSearch.trim().toLowerCase();
    return s.full_name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
  });

  return (
    <div>
      <div style={{ marginBottom: '1rem' }}>
        <Link to="/admin/events">&larr; Back to Manage Events</Link>
      </div>

      <div className="page-header">
        <div>
          <h1 className="page-title">{isEditMode ? 'Edit Event' : 'Create Seminar or Defense'}</h1>
          <p className="page-subtitle">
            Check venue and time conflicts before saving to ensure no overlapping bookings.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="card loading-state" role="status">
          Loading event form...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="card" noValidate>
          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {conflictReport && (
            <div
              className={`alert ${conflictReport.hasConflict ? 'alert-error' : 'alert-success'}`}
              role="alert"
            >
              {conflictReport.hasConflict ? (
                <div>
                  <strong>Scheduling Conflict Detected:</strong>
                  {conflictReport.venueStatus && conflictReport.venueStatus !== 'Available' && (
                    <p style={{ margin: '0.35rem 0 0' }}>
                      Selected venue status is <strong>{conflictReport.venueStatus}</strong>.
                    </p>
                  )}
                  {conflictReport.conflicts && conflictReport.conflicts.length > 0 && (
                    <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.25rem' }}>
                      {conflictReport.conflicts.map((c) => (
                        <li key={c.event_id}>
                          <strong>{c.title}</strong> ({c.event_type}) on{' '}
                          {formatDateReadable(c.event_date)} from {formatTimeShort(c.start_time)}{' '}
                          to {formatTimeShort(c.end_time)} at {c.venue_name}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <span>
                  <strong>No Conflicts Found:</strong> This venue and time slot are available.
                </span>
              )}
            </div>
          )}

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="ev-title" className="form-label">
                Event Title <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="ev-title"
                type="text"
                className="form-input"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                required
                placeholder="e.g., CSC4306 Project Defense - Group B"
              />
            </div>

            <div className="form-group">
              <label htmlFor="ev-type" className="form-label">
                Event Type <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <select
                id="ev-type"
                className="form-select"
                value={form.eventType}
                onChange={(e) => updateField('eventType', e.target.value)}
                required
              >
                <option value="Seminar">Seminar</option>
                <option value="Defense">Defense</option>
              </select>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="ev-date" className="form-label">
                Event Date <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="ev-date"
                type="date"
                className="form-input"
                value={form.eventDate}
                onChange={(e) => updateField('eventDate', e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="ev-start" className="form-label">
                Start Time <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="ev-start"
                type="time"
                className="form-input"
                value={form.startTime}
                onChange={(e) => updateField('startTime', e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="ev-end" className="form-label">
                End Time <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="ev-end"
                type="time"
                className="form-input"
                value={form.endTime}
                onChange={(e) => updateField('endTime', e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="ev-venue" className="form-label">
                Venue <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <select
                id="ev-venue"
                className="form-select"
                value={form.venueId}
                onChange={(e) => updateField('venueId', e.target.value)}
                required
              >
                <option value="">Select a venue...</option>
                {venues.map((v) => (
                  <option key={v.venue_id} value={v.venue_id}>
                    {v.venue_name} ({v.availability_status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="ev-description" className="form-label">
              Description &amp; Notes
            </label>
            <textarea
              id="ev-description"
              className="form-textarea"
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Include room instructions, presentation guidelines, or panel notes..."
            />
          </div>

          {!isEditMode && (
            <fieldset
              style={{
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-sm)',
                padding: '1rem',
                marginBottom: '1.25rem',
              }}
            >
              <legend style={{ fontWeight: 700, padding: '0 0.4rem' }}>
                Assign Students (Optional — You Can Also Assign Later)
              </legend>

              <div className="form-grid" style={{ marginBottom: '0.75rem' }}>
                <div>
                  <label htmlFor="create-student-search" className="form-label">
                    Search Students
                  </label>
                  <input
                    id="create-student-search"
                    type="search"
                    className="form-input"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Filter by student name or email..."
                  />
                </div>
                <div>
                  <label htmlFor="create-project-title" className="form-label">
                    Shared Project Title (Optional)
                  </label>
                  <input
                    id="create-project-title"
                    type="text"
                    className="form-input"
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    placeholder="e.g., Seminar & Defense Scheduler"
                  />
                </div>
              </div>

              <div className="student-select-list" role="group" aria-label="Select students to assign">
                {filteredStudents.length === 0 ? (
                  <p style={{ padding: '0.75rem', margin: 0 }}>No matching students found.</p>
                ) : (
                  filteredStudents.map((s) => (
                    <label key={s.user_id} className="student-select-item">
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.includes(s.user_id)}
                        onChange={() => toggleStudent(s.user_id)}
                      />
                      <span>
                        <strong>{s.full_name}</strong> ({s.email})
                      </span>
                    </label>
                  ))
                )}
              </div>
              <p className="form-hint">
                Selected: {selectedStudentIds.length} student
                {selectedStudentIds.length === 1 ? '' : 's'}
              </p>
            </fieldset>
          )}

          <div className="btn-row">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={checkingConflicts || submitting}
              onClick={handleCheckConflicts}
            >
              {checkingConflicts ? 'Checking...' : 'Check Scheduling Conflicts'}
            </button>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting
                ? 'Saving...'
                : isEditMode
                ? 'Save Event Changes'
                : 'Create Event'}
            </button>

            <Link to="/admin/events" className="btn btn-secondary">
              Cancel
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}

