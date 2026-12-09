import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { savePackage, unsavePackage } from '../services/packageService'

function SavePackageButton({ pkg, className = '' }) {
  const { user } = useAuth()
  const [saved, setSaved] = useState(Boolean(pkg?.is_saved))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (user?.role !== 'customer') return null

  const toggleSaved = async (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (busy) return

    setBusy(true)
    setError('')
    try {
      if (saved) {
        await unsavePackage(pkg.id)
        setSaved(false)
      } else {
        await savePackage(pkg.id)
        setSaved(true)
      }
    } catch (err) {
      console.error('Unable to update saved package:', err)
      setError('Could not update saved package. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className={`save-package-wrap ${className}`}>
      <button
        type="button"
        className={`save-package-button ${saved ? 'is-saved' : ''}`}
        onClick={toggleSaved}
        disabled={busy}
        aria-label={saved ? 'Remove from saved packages' : 'Save package'}
        aria-pressed={saved}
        title={saved ? 'Remove from saved packages' : 'Save package'}
      >
        {saved ? '♥' : '♡'}
      </button>
      {error && <span className="save-package-error" role="alert">{error}</span>}
    </span>
  )
}

export default SavePackageButton
