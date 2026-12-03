import { STATUS_LABELS } from '../utils/format'

function StatusBadge({ status }) {
  return (
    <span className={`pk-badge pk-badge-${status}`}>
      {STATUS_LABELS[status] || status}
    </span>
  )
}

export default StatusBadge
