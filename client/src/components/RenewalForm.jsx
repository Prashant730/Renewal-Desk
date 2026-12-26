import { useState } from 'react'
import { RENEWAL_STATUSES, RENEWAL_TYPES, toFormValues } from '../utils/renewals'
import Field from './Field'

function RenewalForm({ initialValue, saving, error, onCancel, onSubmit }) {
  const [values, setValues] = useState(() => toFormValues(initialValue))

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    onSubmit({
      name: values.name.trim(),
      type: values.type,
      provider: values.provider.trim(),
      identifier: values.identifier.trim(),
      renewalDate: values.renewalDate,
      cost: {
        amount: Number(values.amount),
        currency: values.currency.trim().toUpperCase(),
      },
      status: values.status,
      autoRenew: values.autoRenew,
      notes: values.notes.trim(),
    })
  }

  return (
    <div className="dialog-backdrop" role="presentation">
      <section
        aria-labelledby="renewal-form-title"
        aria-modal="true"
        className="dialog-card"
        role="dialog"
      >
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">{initialValue ? 'UPDATE DETAILS' : 'ADD TO YOUR TRACKER'}</p>
            <h2 id="renewal-form-title">{initialValue ? 'Edit renewal' : 'Add a renewal'}</h2>
          </div>
          <button aria-label="Close form" className="icon-button" onClick={onCancel} type="button">
            ×
          </button>
        </div>

        <form className="renewal-form" onSubmit={handleSubmit}>
          <Field className="field-span" label="Name">
            <input maxLength="120" onChange={(event) => update('name', event.target.value)} required value={values.name} />
          </Field>
          <Field label="Type">
            <select onChange={(event) => update('type', event.target.value)} value={values.type}>
              {RENEWAL_TYPES.map((type) => (
                <option key={type} value={type}>{type === 'ssl' ? 'SSL' : type}</option>
              ))}
            </select>
          </Field>
          <Field label="Provider">
            <input maxLength="120" onChange={(event) => update('provider', event.target.value)} required value={values.provider} />
          </Field>
          <Field label="Identifier">
            <input maxLength="255" onChange={(event) => update('identifier', event.target.value)} value={values.identifier} />
          </Field>
          <Field label="Renewal date">
            <input onChange={(event) => update('renewalDate', event.target.value)} required type="date" value={values.renewalDate} />
          </Field>
          <Field label="Amount">
            <input
              min="0"
              onChange={(event) => update('amount', event.target.value)}
              required
              step="0.01"
              type="number"
              value={values.amount}
            />
          </Field>
          <Field label="Currency">
            <input
              maxLength="3"
              minLength="3"
              onChange={(event) => update('currency', event.target.value)}
              pattern="[A-Za-z]{3}"
              required
              value={values.currency}
            />
          </Field>
          <Field label="Status">
            <select onChange={(event) => update('status', event.target.value)} value={values.status}>
              {RENEWAL_STATUSES.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </Field>
          <label className="checkbox-field field-span">
            <input
              checked={values.autoRenew}
              onChange={(event) => update('autoRenew', event.target.checked)}
              type="checkbox"
            />
            <span>Renews automatically</span>
          </label>
          <Field className="field-span" label="Notes">
            <textarea
              maxLength="1000"
              onChange={(event) => update('notes', event.target.value)}
              rows="3"
              value={values.notes}
            />
          </Field>
          {error && <p className="message message-error field-span" role="alert">{error}</p>}
          <div className="form-actions field-span">
            <button className="button button-quiet" onClick={onCancel} type="button">Cancel</button>
            <button className="button button-primary" disabled={saving} type="submit">
              {saving ? 'Saving…' : initialValue ? 'Save changes' : 'Add renewal'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default RenewalForm
