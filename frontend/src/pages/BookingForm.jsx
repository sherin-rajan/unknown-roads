import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { createBooking } from '../services/bookingService'
import { useAuth } from '../context/AuthContext'
import { getPackageById } from '../services/packageService'
import {
  TRAVELLER_TYPE_LABELS,
  VEHICLE_LABELS,
  extractError,
  formatDate,
  formatPrice,
} from '../utils/format'

const FAMILY_MIN = 3
const FAMILY_MAX = 5

function newTraveller(role) {
  return {
    full_name: '',
    age: '',
    role,
    guardian_name: '',
    guardian_phone: '',
    guardian_consent: false,
  }
}

function BookingForm() {
  const { user } = useAuth()
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [pkg, setPkg] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [departureId, setDepartureId] = useState(searchParams.get('departure') || '')
  const [travellerType, setTravellerType] = useState('')
  const [optionId, setOptionId] = useState('')
  const [count, setCount] = useState(1)
  const [travellers, setTravellers] = useState([])

  const [institutionName, setInstitutionName] = useState('')
  const [designation, setDesignation] = useState('')
  const [healthDeclared, setHealthDeclared] = useState(false)
  const [termsAccepted, setTermsAccepted] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  const isPrivate = pkg?.trip_mode === 'private'
  const isStudent = pkg?.group_type === 'student_group'

  const resizeTravellers = (size, studentTrip = isStudent) => {
    setCount(size)

    setTravellers((previous) =>
      Array.from({ length: size }, (_, index) => {
        if (previous[index]) return previous[index]

        const role = studentTrip ? (index === 0 ? 'teacher' : 'student') : ''
        return newTraveller(role)
      })
    )
  }

  // Load the package.
  useEffect(() => {
    let active = true

    const load = async () => {
      setLoading(true)
      setLoadError('')

      try {
        const response = await getPackageById(id)

        if (!active) return

        const data = response.data
        setPkg(data)
        if (user?.role === 'teacher' && data.group_type === 'student_group') {
          setInstitutionName(user.teacher_institution_name || '')
          setDesignation(user.teacher_designation || '')
        }

        // Group trips start with one traveller. Private trips wait for a type.
        if (data.trip_mode === 'group') {
          const studentTrip = data.group_type === 'student_group'
          setCount(1)
          setTravellers([newTraveller(studentTrip ? 'teacher' : '')])
        } else {
          setCount(0)
          setTravellers([])
        }
      } catch (err) {
        console.error('Unable to load the package for booking:', err)

        if (active) {
          setLoadError(
            err.response?.status === 404
              ? 'This package could not be found.'
              : 'Unable to load this package. Please try again.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [id, user?.role, user?.teacher_institution_name, user?.teacher_designation])

  if (loading) {
    return (
      <div className="app">
        <Navbar />
        <p className="empty-message">Loading booking form...</p>
      </div>
    )
  }

  if (loadError || !pkg) {
    return (
      <div className="app">
        <Navbar />

        <main className="pk-page pk-center">
          <h2>Something went wrong</h2>
          <p>{loadError || 'This package could not be found.'}</p>

          <Link to="/packages" className="pk-link">
            ← Back to all packages
          </Link>
        </main>
      </div>
    )
  }

  const bookableDepartures = (pkg.departures || []).filter(
    (item) => item.is_booking_open && item.availability_status === 'available'
  )

  const departure = (pkg.departures || []).find(
    (item) => String(item.id) === String(departureId)
  )

  const options = departure?.private_options || []
  const hasOptions = options.length > 0

  const typeChoices = hasOptions
    ? [...new Set(options.map((option) => option.traveller_type))]
    : ['solo', 'couple', 'family']

  const optionsForType = options.filter(
    (option) => option.traveller_type === travellerType
  )

  const selectedOption = options.find(
    (option) => String(option.id) === String(optionId)
  )

  const needsHealth =
    pkg.difficulty === 'challenging' ||
    Number(pkg.destination_info?.altitude_m || 0) >= 3000

  const maxSeats = departure?.available_seats ?? 1

  // What the customer will roughly pay. The server works out the real price.
  let total = null

  if (departure && count > 0) {
    if (isPrivate && selectedOption) {
      total =
        selectedOption.price_basis === 'per_person'
          ? Number(selectedOption.price) * count
          : Number(selectedOption.price)
    } else if (
      departure.price_per_person !== null &&
      departure.price_per_person !== undefined &&
      (!isPrivate || !hasOptions)
    ) {
      total = Number(departure.price_per_person) * count
    }
  }

  const chooseDeparture = (value) => {
    setDepartureId(String(value))
    setSearchParams({ departure: String(value) }, { replace: true })

    setTravellerType('')
    setOptionId('')

    if (isPrivate) {
      setCount(0)
      setTravellers([])
    } else {
      resizeTravellers(1)
    }
  }

  const chooseType = (type) => {
    setTravellerType(type)
    setOptionId('')

    const size = type === 'solo' ? 1 : type === 'couple' ? 2 : FAMILY_MIN
    resizeTravellers(size)
  }

  const updateTraveller = (index, field, value) => {
    setTravellers((previous) =>
      previous.map((item, position) =>
        position === index ? { ...item, [field]: value } : item
      )
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')

    if (!departure) {
      setFormError('Please choose a departure.')
      return
    }

    if (isPrivate && !travellerType) {
      setFormError('Please choose who is travelling.')
      return
    }

    if (isPrivate && hasOptions && !selectedOption) {
      setFormError('Please choose how you want to travel.')
      return
    }

    if (travellers.some((item) => !item.full_name.trim())) {
      setFormError('Please enter the name of every traveller.')
      return
    }

    if (!termsAccepted) {
      setFormError('Please accept the terms and the cancellation policy.')
      return
    }

    const payload = {
      departure: departure.id,
      number_of_travellers: count,
      travellers: travellers.map((item) => {
        const row = { full_name: item.full_name.trim() }

        if (item.age !== '') row.age = Number(item.age)

        if (isStudent) {
          row.role = item.role

          if (item.guardian_name) row.guardian_name = item.guardian_name.trim()
          if (item.guardian_phone) row.guardian_phone = item.guardian_phone.trim()
          row.guardian_consent = item.guardian_consent
        }

        return row
      }),
      health_declared: healthDeclared,
      terms_accepted: termsAccepted,
    }

    if (isPrivate) {
      payload.traveller_type = travellerType

      if (selectedOption) payload.vehicle = selectedOption.vehicle
    }

    if (isStudent) {
      payload.institution_name = institutionName.trim()
      payload.institution_designation = designation.trim()
    }

    setSubmitting(true)

    try {
      const response = await createBooking(payload)

      navigate(`/my-bookings/${response.data.id}`, {
        state: {
          message:
            'Your booking has been sent. We will review it and update you here.',
        },
      })
    } catch (err) {
      console.error('Booking failed:', err)
      setFormError(extractError(err, 'We could not send your booking. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="app">
      <Navbar />

      <main className="pk-page pk-narrow">
        <Link to={`/packages/${pkg.id}`} className="pk-back-dark">
          ← Back to {pkg.name}
        </Link>

        <h1>Book your trip</h1>
        <p className="pk-muted">{pkg.name}</p>

        {pkg.status !== 'scheduled' ? (
          <div className="pk-banner">
            This trip is not open for booking yet.
          </div>
        ) : (
          <form className="pk-form pk-booking-form" onSubmit={handleSubmit}>
            {formError && (
              <div className="form-error" role="alert">
                {formError}
              </div>
            )}

            <fieldset>
              <legend>1. Choose your departure</legend>

              {bookableDepartures.length === 0 ? (
                <p className="pk-muted">
                  No departures are open for booking right now.
                </p>
              ) : (
                <div className="pk-choice-list">
                  {bookableDepartures.map((item) => (
                    <label
                      key={item.id}
                      className={
                        String(item.id) === String(departureId)
                          ? 'pk-choice pk-selected'
                          : 'pk-choice'
                      }
                    >
                      <input
                        type="radio"
                        name="departure"
                        checked={String(item.id) === String(departureId)}
                        onChange={() => chooseDeparture(item.id)}
                      />
                      <span>
                        <strong>
                          {formatDate(item.start_date)} - {formatDate(item.end_date)}
                        </strong>
                        {pkg.trip_mode === 'group' && (
                          <small>
                            {item.available_seats} seats left ·{' '}
                            {formatPrice(item.price_per_person)} per person
                          </small>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              )}

              {departureId && !departure && (
                <p className="form-error">
                  That departure is not available. Please choose another.
                </p>
              )}
            </fieldset>

            {departure && isPrivate && (
              <fieldset>
                <legend>2. Who is travelling?</legend>

                <div className="pk-choice-list pk-inline">
                  {typeChoices.map((type) => (
                    <label
                      key={type}
                      className={
                        travellerType === type ? 'pk-choice pk-selected' : 'pk-choice'
                      }
                    >
                      <input
                        type="radio"
                        name="traveller-type"
                        checked={travellerType === type}
                        onChange={() => chooseType(type)}
                      />
                      <span>
                        <strong>{TRAVELLER_TYPE_LABELS[type]}</strong>
                        <small>
                          {type === 'solo' && '1 person'}
                          {type === 'couple' && '2 people'}
                          {type === 'family' && `${FAMILY_MIN} to ${FAMILY_MAX} people`}
                        </small>
                      </span>
                    </label>
                  ))}
                </div>

                {travellerType === 'family' && (
                  <label className="pk-inline-field">
                    Number of travellers
                    <select
                      value={count}
                      onChange={(event) => resizeTravellers(Number(event.target.value))}
                    >
                      {Array.from(
                        { length: FAMILY_MAX - FAMILY_MIN + 1 },
                        (_, index) => FAMILY_MIN + index
                      ).map((number) => (
                        <option key={number} value={number}>
                          {number}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </fieldset>
            )}

            {departure && isPrivate && hasOptions && travellerType && (
              <fieldset>
                <legend>3. How do you want to travel?</legend>

                {optionsForType.length === 0 ? (
                  <p className="pk-muted">
                    No options are available for this choice.
                  </p>
                ) : (
                  <div className="pk-choice-list">
                    {optionsForType.map((option) => {
                      const soldOut = option.slots_left === 0

                      return (
                        <label
                          key={option.id}
                          className={
                            String(option.id) === String(optionId)
                              ? 'pk-choice pk-selected'
                              : soldOut
                                ? 'pk-choice pk-disabled'
                                : 'pk-choice'
                          }
                        >
                          <input
                            type="radio"
                            name="option"
                            disabled={soldOut}
                            checked={String(option.id) === String(optionId)}
                            onChange={() => setOptionId(String(option.id))}
                          />
                          <span>
                            <strong>{VEHICLE_LABELS[option.vehicle]}</strong>
                            <small>
                              {formatPrice(option.price)}{' '}
                              {option.price_basis === 'per_person'
                                ? 'per person'
                                : 'for the whole booking'}
                              {' · '}
                              {soldOut ? 'Fully booked' : `${option.slots_left} left`}
                            </small>
                          </span>
                        </label>
                      )
                    })}
                  </div>
                )}
              </fieldset>
            )}

            {departure && !isPrivate && (
              <fieldset>
                <legend>2. How many travellers?</legend>

                <label className="pk-inline-field">
                  Number of travellers
                  <input
                    type="number"
                    min={1}
                    max={maxSeats}
                    value={count}
                    onChange={(event) => {
                      const value = Math.max(
                        1,
                        Math.min(maxSeats, Number(event.target.value) || 1)
                      )
                      resizeTravellers(value)
                    }}
                  />
                </label>

                <p className="pk-muted">{maxSeats} seats are left on this departure.</p>
              </fieldset>
            )}

            {departure && count > 0 && (
              <fieldset>
                <legend>Traveller details</legend>

                {isStudent && (
                  <p className="pk-note">
                    Mark each person as a student or a teacher. This trip needs
                    one teacher for every {pkg.students_per_teacher} students.
                  </p>
                )}

                {travellers.map((traveller, index) => {
                  const isMinor =
                    isStudent &&
                    traveller.role === 'student' &&
                    traveller.age !== '' &&
                    Number(traveller.age) < 18

                  return (
                    <div className="pk-traveller" key={index}>
                      <p className="pk-traveller-title">Traveller {index + 1}</p>

                      <div className="pk-grid-2">
                        <label>
                          Full name
                          <input
                            value={traveller.full_name}
                            onChange={(event) =>
                              updateTraveller(index, 'full_name', event.target.value)
                            }
                            required
                          />
                        </label>

                        <label>
                          Age
                          <input
                            type="number"
                            min={0}
                            max={110}
                            value={traveller.age}
                            onChange={(event) =>
                              updateTraveller(index, 'age', event.target.value)
                            }
                          />
                        </label>

                        {isStudent && (
                          <label>
                            Role
                            <select
                              value={traveller.role}
                              onChange={(event) =>
                                updateTraveller(index, 'role', event.target.value)
                              }
                            >
                              <option value="teacher">Teacher</option>
                              <option value="student">Student</option>
                            </select>
                          </label>
                        )}
                      </div>

                      {isMinor && (
                        <div className="pk-grid-2 pk-guardian">
                          <label>
                            Guardian name
                            <input
                              value={traveller.guardian_name}
                              onChange={(event) =>
                                updateTraveller(index, 'guardian_name', event.target.value)
                              }
                            />
                          </label>

                          <label>
                            Guardian phone
                            <input
                              value={traveller.guardian_phone}
                              onChange={(event) =>
                                updateTraveller(index, 'guardian_phone', event.target.value)
                              }
                            />
                          </label>

                          <label className="pk-check pk-span">
                            <input
                              type="checkbox"
                              checked={traveller.guardian_consent}
                              onChange={(event) =>
                                updateTraveller(
                                  index,
                                  'guardian_consent',
                                  event.target.checked
                                )
                              }
                            />
                            The guardian has given consent for this student to travel.
                          </label>
                        </div>
                      )}
                    </div>
                  )
                })}
              </fieldset>
            )}

            {departure && isStudent && (
              <fieldset>
                <legend>School or college</legend>

                <div className="pk-grid-2">
                  <label>
                    Name of school or college
                    <input
                      value={institutionName}
                      onChange={(event) => setInstitutionName(event.target.value)}
                      readOnly={user?.role === 'teacher'}
                      required
                    />
                  </label>

                  <label>
                    Your designation
                    <input
                      value={designation}
                      onChange={(event) => setDesignation(event.target.value)}
                      placeholder="For example: Teacher"
                      readOnly={user?.role === 'teacher'}
                      required
                    />
                  </label>
                </div>

                <p className="pk-note">
                  Your verified institution details are used for this booking. After submitting, upload the school or college authorisation letter. We check it before approving the trip.
                </p>
              </fieldset>
            )}

            {departure && (
              <fieldset>
                <legend>Before you book</legend>

                {needsHealth && (
                  <label className="pk-check">
                    <input
                      type="checkbox"
                      checked={healthDeclared}
                      onChange={(event) => setHealthDeclared(event.target.checked)}
                    />
                    I confirm that everyone travelling is fit for a demanding
                    trip at altitude.
                  </label>
                )}

                <label className="pk-check">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(event) => setTermsAccepted(event.target.checked)}
                  />
                  I am 18 or older, and I accept the terms and the cancellation
                  policy. I understand that reaching the start point is my own
                  responsibility.
                </label>
              </fieldset>
            )}

            {departure && (
              <div className="pk-summary-box">
                <div>
                  <small>Estimated total</small>
                  <strong>{total !== null ? formatPrice(total) : '-'}</strong>
                </div>

                <button type="submit" className="pk-button" disabled={submitting}>
                  {submitting ? 'Sending...' : 'Send booking'}
                </button>
              </div>
            )}

            {departure && (
              <p className="pk-note">
                You will not be charged yet. We review your booking first, then
                you complete the payment.
              </p>
            )}
          </form>
        )}
      </main>

      <Footer />
    </div>
  )
}

export default BookingForm
