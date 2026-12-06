/**
 * Accessible status badge that pairs a clear text label and symbol with color
 * so status is never communicated by color alone.
 */
const STATUS_CONFIG = {
  Scheduled: { className: 'badge-success', symbol: '✓', label: 'Scheduled' },
  Cancelled: { className: 'badge-danger', symbol: '✕', label: 'Cancelled' },
  Available: { className: 'badge-success', symbol: '✓', label: 'Available' },
  Maintenance: { className: 'badge-warning', symbol: '!', label: 'Maintenance' },
  Unavailable: { className: 'badge-danger', symbol: '✕', label: 'Unavailable' },
  Pending: { className: 'badge-warning', symbol: '•', label: 'Pending' },
  Displayed: { className: 'badge-info', symbol: '◎', label: 'Displayed' },
  Read: { className: 'badge-neutral', symbol: '✓', label: 'Read' },
  Approaching: { className: 'badge-warning', symbol: '⏰', label: 'Approaching Soon' },
  Seminar: { className: 'badge-info', symbol: '◆', label: 'Seminar' },
  Defense: { className: 'badge-neutral', symbol: '★', label: 'Defense' },
};

export default function StatusBadge({ status, label }) {
  const config = STATUS_CONFIG[status] || {
    className: 'badge-neutral',
    symbol: '•',
    label: status || 'Unknown',
  };

  return (
    <span className={`badge ${config.className}`}>
      <span aria-hidden="true">{config.symbol}</span>
      <span>{label || config.label}</span>
    </span>
  );
}

