import { useEffect, useState } from 'react';
import apiRequest from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function AdminVenuesPage() {
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [venueName, setVenueName] = useState('');
  const [location, setLocation] = useState('');
  const [capacity, setCapacity] = useState('');
  const [availabilityStatus, setAvailabilityStatus] = useState('Available');
  const [submitting, setSubmitting] = useState(false);

  async function loadVenues() {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/venues');
      setVenues(data.venues || []);
    } catch (err) {
      setError(err.message || 'Unable to load venues.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadVenues();
  }, []);

  function resetForm() {
    setEditingId(null);
    setVenueName('');
    setLocation('');
    setCapacity('');
    setAvailabilityStatus('Available');
  }

  function startEdit(venue) {
    setEditingId(venue.venue_id);
    setVenueName(venue.venue_name);
    setLocation(venue.location);
    setCapacity(venue.capacity ? String(venue.capacity) : '');
    setAvailabilityStatus(venue.availability_status);
    setError('');
    setFeedback('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setFeedback('');

    if (venueName.trim().length < 2 || location.trim().length < 2) {
      setError('Venue name and location are required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        venueName: venueName.trim(),
        location: location.trim(),
        capacity: capacity ? Number(capacity) : null,
        availabilityStatus,
      };

      if (editingId) {
        await apiRequest(`/venues/${editingId}`, { method: 'PATCH', body: payload });
        setFeedback('Venue updated successfully.');
      } else {
        await apiRequest('/venues', { method: 'POST', body: payload });
        setFeedback('Venue added successfully.');
      }

      resetForm();
      await loadVenues();
    } catch (err) {
      setError(err.message || 'Unable to save venue.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Manage Venues</h1>
          <p className="page-subtitle">
            Add lecture halls, seminar rooms, and update venue availability status.
          </p>
        </div>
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

      <section className="card" aria-labelledby="venue-form-heading">
        <h2 id="venue-form-heading">{editingId ? 'Edit Venue' : 'Add New Venue'}</h2>
        <form onSubmit={handleSubmit} noValidate>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="venue-name" className="form-label">
                Venue Name <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="venue-name"
                type="text"
                className="form-input"
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                required
                placeholder="e.g., CS Seminar Room 102"
              />
            </div>

            <div className="form-group">
              <label htmlFor="venue-location" className="form-label">
                Building / Location <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="venue-location"
                type="text"
                className="form-input"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                required
                placeholder="e.g., Faculty of Computing, 2nd Floor"
              />
            </div>

            <div className="form-group">
              <label htmlFor="venue-capacity" className="form-label">
                Capacity (Optional)
              </label>
              <input
                id="venue-capacity"
                type="number"
                min="1"
                className="form-input"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                placeholder="e.g., 40"
              />
            </div>

            <div className="form-group">
              <label htmlFor="venue-status" className="form-label">
                Availability Status
              </label>
              <select
                id="venue-status"
                className="form-select"
                value={availabilityStatus}
                onChange={(e) => setAvailabilityStatus(e.target.value)}
              >
                <option value="Available">Available</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Unavailable">Unavailable</option>
              </select>
            </div>
          </div>

          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : editingId ? 'Save Venue Changes' : 'Add Venue'}
            </button>
            {editingId && (
              <button type="button" className="btn btn-secondary" onClick={resetForm}>
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="card" aria-labelledby="venues-list-heading">
        <h2 id="venues-list-heading">Existing Venues</h2>
        {loading ? (
          <div className="loading-state" role="status">
            Loading venues...
          </div>
        ) : venues.length === 0 ? (
          <div className="empty-state">
            <p>No venues found.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Venue Name</th>
                  <th scope="col">Location</th>
                  <th scope="col">Capacity</th>
                  <th scope="col">Status</th>
                  <th scope="col">Scheduled Events</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {venues.map((v) => (
                  <tr key={v.venue_id}>
                    <td>
                      <strong>{v.venue_name}</strong>
                    </td>
                    <td>{v.location}</td>
                    <td>{v.capacity ?? '—'}</td>
                    <td>
                      <StatusBadge status={v.availability_status} />
                    </td>
                    <td>{v.scheduled_events_count ?? 0}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => startEdit(v)}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

