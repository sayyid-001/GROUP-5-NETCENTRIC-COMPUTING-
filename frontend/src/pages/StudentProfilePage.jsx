import { useEffect, useState } from 'react';
import apiRequest from '../services/api';

export default function StudentProfilePage() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadProfile() {
      setLoading(true);
      setError('');
      try {
        const data = await apiRequest('/profile');
        setProfile(data.profile);
      } catch (err) {
        setError(err.message || 'Unable to load profile.');
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Profile</h1>
          <p className="page-subtitle">Your student account details and activity summary.</p>
        </div>
      </div>

      {loading ? (
        <div className="card loading-state" role="status">
          Loading profile...
        </div>
      ) : error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : (
        profile && (
          <>
            <section className="card" aria-labelledby="profile-info-heading">
              <h2 id="profile-info-heading">Account Information</h2>
              <dl className="detail-grid">
                <div className="detail-item">
                  <dt>Full Name</dt>
                  <dd>{profile.fullName}</dd>
                </div>
                <div className="detail-item">
                  <dt>Email Address</dt>
                  <dd>{profile.email}</dd>
                </div>
                <div className="detail-item">
                  <dt>Account Role</dt>
                  <dd>{profile.role}</dd>
                </div>
                <div className="detail-item">
                  <dt>Member Since</dt>
                  <dd>{new Date(profile.createdAt).toLocaleDateString()}</dd>
                </div>
              </dl>
            </section>

            {profile.stats && (
              <section className="stats-grid" aria-label="Student schedule statistics">
                <div className="stat-card">
                  <p className="stat-label">Assigned Events</p>
                  <p className="stat-value">{profile.stats.assignedEventsCount}</p>
                </div>
                <div className="stat-card">
                  <p className="stat-label">Upcoming Events</p>
                  <p className="stat-value">{profile.stats.upcomingEventsCount}</p>
                </div>
                <div className="stat-card">
                  <p className="stat-label">Unread Reminders</p>
                  <p className="stat-value">{profile.stats.unreadRemindersCount}</p>
                </div>
              </section>
            )}
          </>
        )
      )}
    </div>
  );
}

