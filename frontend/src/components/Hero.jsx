import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function Hero() {
  const { user, loading } = useAuth()

  return (
    <section className="hero">
      <p className="hero-tagline">
        YOUR NEXT ADVENTURE STARTS HERE
      </p>

      <h2>
        Discover the road less travelled.
      </h2>

      <p className="hero-description">
        Small-group and private trips to the hidden corners of North East
        India, with local guides who know every road and story.
      </p>

      <div className="hero-actions">
        <Link to="/packages" className="hero-button">
          Explore Packages
        </Link>

        <a href="#destinations" className="hero-button hero-button-secondary">
          Browse Destinations
        </a>

        {!loading && !user && (
          <Link to="/register" className="hero-button hero-button-secondary">
            Register free
          </Link>
        )}
      </div>
    </section>
  )
}

export default Hero
