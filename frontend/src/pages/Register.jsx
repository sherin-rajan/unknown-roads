import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { registerUser } from '../services/authService'

function Register() {
  const navigate = useNavigate()
  const location = useLocation()

  const [formData, setFormData] = useState({
    username: '',
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    password2: '',
    account_type: 'customer',
    institution_name: '',
    designation: '',
    institution_location: '',
    proof_document: null,
  })

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (event) => {
    const { name, value, files } = event.target
    setFormData({
      ...formData,
      [name]: name === 'proof_document' ? files[0] : value,
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const submission = new FormData()
      Object.entries(formData).forEach(([key, value]) => {
        if (value !== null && value !== '') submission.append(key, value)
      })
      const result = await registerUser(submission)
      navigate('/login', {
        state: {
          message: result.message + ' Please log in.',
          from: location.state?.from,
        },
      })
    } catch (err) {
      const data = err.response?.data

      if (data && typeof data === 'object') {
        const messages = Object.entries(data).flatMap(([field, value]) => {
          const errors = Array.isArray(value) ? value : [value]
          return errors.map((message) => `${field}: ${message}`)
        })
        setError(messages.join(' '))
      } else {
        setError('Registration failed. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link to="/" className="auth-brand">Unknown Roads</Link>
        <h1>Create your account</h1>
        <p>Join Unknown Roads and start planning your next adventure.</p>

        {error && <div className="auth-error" role="alert">{error}</div>}

        <form onSubmit={handleSubmit} encType="multipart/form-data">
          <label htmlFor="account_type">Account type *</label>
          <select id="account_type" name="account_type" value={formData.account_type} onChange={handleChange}>
            <option value="customer">Customer</option>
            <option value="teacher">Teacher</option>
          </select>

          {formData.account_type === 'teacher' && (
            <div className="teacher-registration-fields">
              <h2>Institution details</h2>
              <p>Submit your institution information and proof. Your teacher account will remain pending until a manager verifies it.</p>
              <label htmlFor="institution_name">School / College name *</label>
              <input id="institution_name" name="institution_name" value={formData.institution_name} onChange={handleChange} required />

              <label htmlFor="designation">Designation *</label>
              <input id="designation" name="designation" value={formData.designation} onChange={handleChange} required />

              <label htmlFor="institution_location">Institution location *</label>
              <input id="institution_location" name="institution_location" value={formData.institution_location} onChange={handleChange} required />

              <label htmlFor="proof_document">Teacher ID / Employment proof (PDF, JPG or PNG, max 5 MB) *</label>
              <input id="proof_document" name="proof_document" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={handleChange} required />
            </div>
          )}

          <label htmlFor="first_name">First name</label>
          <input
            id="first_name"
            name="first_name"
            value={formData.first_name}
            onChange={handleChange}
            autoComplete="given-name"
          />

          <label htmlFor="last_name">Last name</label>
          <input
            id="last_name"
            name="last_name"
            value={formData.last_name}
            onChange={handleChange}
            autoComplete="family-name"
          />

          <label htmlFor="username">Username *</label>
          <input
            id="username"
            name="username"
            value={formData.username}
            onChange={handleChange}
            autoComplete="username"
            required
          />

          <label htmlFor="email">Email *</label>
          <input
            id="email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
            required
          />

          <label htmlFor="password">Password *</label>
          <input
            id="password"
            name="password"
            type="password"
            value={formData.password}
            onChange={handleChange}
            autoComplete="new-password"
            required
          />

          <label htmlFor="password2">Confirm password *</label>
          <input
            id="password2"
            name="password2"
            type="password"
            value={formData.password2}
            onChange={handleChange}
            autoComplete="new-password"
            required
          />

          <button type="submit" disabled={loading}>
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </section>
    </main>
  )
}

export default Register
