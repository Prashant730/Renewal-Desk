import { formatCost, formatDate } from '../utils/renewals'

function RenewalCard({ renewal, onEdit, onDelete, deleting }) {
  return (
    <article className="renewal-card">
      <div className="renewal-main">
        <div className={`type-icon type-${renewal.type}`} aria-hidden="true">
          {renewal.type === 'domain' ? 'D' : renewal.type === 'ssl' ? 'S' : '↻'}
        </div>
        <div className="renewal-title">
          <div className="renewal-name-row">
            <h3>{renewal.name}</h3>
            <span className={`status-pill status-${renewal.status}`}>{renewal.status}</span>
          </div>
          <p>{renewal.provider}{renewal.identifier ? ` · ${renewal.identifier}` : ''}</p>
        </div>
      </div>
      <div className="renewal-detail">
        <span className="detail-label">RENEWS</span>
        <strong>{formatDate(renewal.renewalDate)}</strong>
      </div>
      <div className="renewal-detail renewal-cost">
        <span className="detail-label">COST</span>
        <strong>{formatCost(renewal.cost)}</strong>
      </div>
      <div className="renewal-actions">
        {renewal.autoRenew && <span className="auto-renew">Auto-renew</span>}
        <button aria-label={`Edit ${renewal.name}`} className="icon-button" onClick={() => onEdit(renewal)} type="button">
          Edit
        </button>
        <button
          aria-label={`Delete ${renewal.name}`}
          className="icon-button icon-button-danger"
          disabled={deleting}
          onClick={() => onDelete(renewal)}
          type="button"
        >
          {deleting ? '…' : 'Delete'}
        </button>
      </div>
    </article>
  )
}

export default RenewalCard
