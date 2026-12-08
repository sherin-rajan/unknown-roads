import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import Footer from '../components/Footer'
import PackageCard from '../components/PackageCard'
import Pagination from '../components/Pagination'
import {
  getPackageCategories,
  getPackages,
} from '../services/packageService'
import { toList } from '../utils/format'

const PAGE_SIZE = 5

const TYPE_OPTIONS = [
  { value: '', label: 'All trips' },
  { value: 'private', label: 'Private trips' },
  { value: 'open_group', label: 'Stranger group trips' },
  { value: 'student_group', label: 'Student trips' },
]

function Packages() {
  const { user } = useAuth()
  const isTeacher = user?.role === 'teacher'
  const [searchParams, setSearchParams] = useSearchParams()

  const tripMode = searchParams.get('trip_mode') || ''
  const groupType = searchParams.get('group_type') || ''
  const category = searchParams.get('category') || ''
  const destination = searchParams.get('destination') || ''
  const search = searchParams.get('search') || ''
  const page = Number(searchParams.get('page')) || 1

  const typeValue = tripMode === 'private' ? 'private' : groupType

  const [packages, setPackages] = useState([])
  const [categories, setCategories] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchText, setSearchText] = useState(search)

  // Change one or more filters. Going back to page 1 unless the page changes.
  const updateParams = (changes) => {
    const next = new URLSearchParams(searchParams)

    Object.entries(changes).forEach(([key, value]) => {
      if (value) {
        next.set(key, value)
      } else {
        next.delete(key)
      }
    })

    if (!('page' in changes)) {
      next.delete('page')
    }

    setSearchParams(next)
  }

  const changeType = (value) => {
    updateParams({
      trip_mode: value === 'private' ? 'private' : '',
      group_type: value && value !== 'private' ? value : '',
    })
  }

  const handleSearch = (event) => {
    event.preventDefault()
    updateParams({ search: searchText.trim() })
  }

  const clearFilters = () => {
    setSearchText('')
    setSearchParams(new URLSearchParams())
  }

  const hasFilters = Boolean(
    tripMode || groupType || category || destination || search
  )

  // Trip styles for the filter chips
  useEffect(() => {
    let active = true

    const loadCategories = async () => {
      try {
        const response = await getPackageCategories()

        if (active) setCategories(toList(response.data))
      } catch (err) {
        console.error('Unable to load trip styles:', err)
      }
    }

    loadCategories()

    return () => {
      active = false
    }
  }, [])

  // Packages, whenever a filter or the page changes
  useEffect(() => {
    let active = true

    const loadPackages = async () => {
      setLoading(true)
      setError('')

      const params = { page }

      if (tripMode) params.trip_mode = tripMode
      if (groupType) params.group_type = groupType
      if (category) params.category = category
      if (destination) params.destination = destination
      if (search) params.search = search

      try {
        const response = await getPackages(params)

        if (active) {
          setPackages(response.data.results ?? [])
          setTotalCount(response.data.count ?? 0)
        }
      } catch (err) {
        console.error('Unable to load packages:', err)

        if (active) {
          setError('Unable to load packages. Please try again.')
          setPackages([])
          setTotalCount(0)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadPackages()

    return () => {
      active = false
    }
  }, [tripMode, groupType, category, destination, search, page])

  return (
    <div className="app">
      <Navbar />

      <main className="pk-page">
        <header className="pk-page-header">
          <p className="section-label">{isTeacher ? 'INSTITUTE PORTAL' : 'OUR TRIPS'}</p>
          <h1>{isTeacher ? 'Student Trips for Your Institution' : 'Find your next journey'}</h1>
          <p>
            {isTeacher
              ? 'Explore educational trips designed for schools and colleges.'
              : 'Private trips and group trips across the hidden corners of North East India.'}
          </p>
        </header>

        <section className="pk-filters">
          <form className="pk-search" onSubmit={handleSearch}>
            <input
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Search by trip or place"
              aria-label="Search packages"
            />
            <button type="submit">Search</button>
          </form>

          {!isTeacher && (
            <label className="pk-select">
              <span>Trip type</span>
              <select
                value={typeValue}
                onChange={(event) => changeType(event.target.value)}
              >
                {TYPE_OPTIONS.filter((option) => option.value !== 'student_group').map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>

        <div className="pk-style-filter" role="group" aria-label="Trip style">
          <button
            type="button"
            className={category === '' ? 'pk-chip-button pk-active' : 'pk-chip-button'}
            onClick={() => updateParams({ category: '' })}
          >
            All styles
          </button>

          {categories.map((style) => (
            <button
              type="button"
              key={style.id}
              className={
                category === String(style.id)
                  ? 'pk-chip-button pk-active'
                  : 'pk-chip-button'
              }
              onClick={() => updateParams({ category: String(style.id) })}
            >
              {style.name}
            </button>
          ))}
        </div>

        {destination && (
          <p className="pk-note">
            Showing trips to one destination.{' '}
            <button
              type="button"
              className="pk-link-button"
              onClick={() => updateParams({ destination: '' })}
            >
              Show all
            </button>
          </p>
        )}

        {error ? (
          <p className="error-message">{error}</p>
        ) : loading ? (
          <p className="empty-message">Loading packages...</p>
        ) : packages.length === 0 ? (
          <div className="empty-state">
            <h3>No trips found</h3>
            <p>
              We couldn&apos;t find a trip that matches your search. Try
              different filters.
            </p>

            {hasFilters && (
              <button
                type="button"
                className="clear-filters-button"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <p className="pk-count">
              {totalCount} {totalCount === 1 ? 'trip' : 'trips'} found
            </p>

            <div className="pk-grid">
              {packages.map((pkg) => (
                <PackageCard key={pkg.id} pkg={pkg} />
              ))}
            </div>

            <Pagination
              page={page}
              totalCount={totalCount}
              pageSize={PAGE_SIZE}
              onChange={(nextPage) => updateParams({ page: String(nextPage) })}
            />
          </>
        )}

        {!isTeacher && (
          <p className="pk-note pk-center">
            Looking for a place first?{' '}
            <Link to="/#destinations" className="pk-link">
              Browse destinations
            </Link>
          </p>
        )}
      </main>

      <Footer />
    </div>
  )
}

export default Packages
