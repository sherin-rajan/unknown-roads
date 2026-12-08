import { STATUS_LABELS } from '../utils/format'

function StatusBadge({ status, label }) {
  return (
    <span className={`pk-badge pk-badge-${status}`}>
      {label || STATUS_LABELS[status] || status}
    </span>
  )
}

export default StatusBadge
