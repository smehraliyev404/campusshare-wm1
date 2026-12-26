import { getStatusLabel, getStatusTone } from '../utils/status.js'
import './StatusBadge.css'

export default function StatusBadge({ status }) {
  const label = getStatusLabel(status)
  const tone = getStatusTone(status)

  return <span className={'status-badge status-badge--' + tone}>{label}</span>
}
