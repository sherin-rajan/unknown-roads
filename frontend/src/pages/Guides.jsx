import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import GuideCard from '../components/GuideCard'
import Pagination from '../components/Pagination'
import { getGuides } from '../services/guideService'

const PAGE_SIZE = 5

function Guides() {
  const [searchParams, setSearchParams] = useSearchParams()

  const search = searchParams.get('search') || ''
  const destination = searchParams.get('destination') || ''
  const page = Number(searchParams.get('page')) || 1

  const [guides, setGuides] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchText, setSearchText] = useState(search)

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

  const handleSearch = (event) => {
    event.preventDefault()
    updateParams({ search: searchText.trim() })
  }

  useEffect(() => {
    let active = true

    const load = async () => {
      setLoading(true)
      setError('')

      const params = { page }

      if (search) params.search = search
      if (destination) params.destination = destination

      try {
        const response = await getGuides(params)

        if (active) {
          setGuides(response.data.results ?? [])
          setTotalCount(response.data.count ?? 0)
        }
      } catch (err) {
        console.error('Unable to load guides:', err)

        if (active) {
          setError('Unable to load guides. Please try again.')
          setGuides([])
          setTotalCount(0)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [search, destination, page])

  return (
    <div className="app">
      <Navbar />

      <main className="pk-page pk-narrow">
        <header className="pk-page-header">
          <p className="section-label">LOCAL EXPERTS</p>
          <h1>Meet our guides</h1>
          <p>
            People who grew up on these roads. Travelling on your own? Book a
            guide for the days you need.
          </p>
        </header>

        <section className="pk-filters">
          <form className="pk-search" onSubmit={handleSearch}>
            <input
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Search by name or language"
              aria-label="Search guides"
            />
            <button type="submit">Search</button>
          </form>
        </section>

        {destination && (
          <p className="pk-note">
            Showing guides for one destination.{' '}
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
          <p className="empty-message">Loading guides...</p>
        ) : guides.length === 0 ? (
          <div className="empty-state">
            <h3>No guides found</h3>
            <p>Try a different search.</p>
          </div>
        ) : (
          <>
            <div className="pk-guide-list">
              {guides.map((guide) => (
                <GuideCard key={guide.id} guide={guide} />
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
      </main>

      <Footer />
    </div>
  )
}

export default Guides
