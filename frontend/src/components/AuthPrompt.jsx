import { Link } from 'react-router-dom'

// Friendly sign-up popup for visitors who click Book / Ask a question.
function AuthPrompt({ open, onClose, returnTo, title, message }) {
  if (!open) return null

  return (
    <div className="pk-modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="pk-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pk-auth-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="pk-modal-close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>

        <h3 id="pk-auth-title">
          {title || 'Create a free account to continue'}
        </h3>

        <p>
          {message ||
            'It takes about a minute. You can keep browsing without an account.'}
        </p>

        <div className="pk-modal-actions">
          <Link
            to="/register"
            state={{ from: returnTo }}
            className="pk-button"
          >
            Create free account
          </Link>

          <Link
            to="/login"
            state={{ from: returnTo }}
            className="pk-button pk-button-outline"
          >
            I already have an account
          </Link>
        </div>
      </div>
    </div>
  )
}

export default AuthPrompt
