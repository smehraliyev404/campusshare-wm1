import { Link, NavLink } from 'react-router-dom'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import UserSwitcher from './UserSwitcher.jsx'
import UnreadBadge from './UnreadBadge.jsx'
import Loading from './Loading.jsx'
import ErrorMessage from './ErrorMessage.jsx'
import './Layout.css'

export default function Layout({ children }) {
  const { currentUser, currentUserId, error, refreshCurrentUser } = useCurrentUser()

  const isProvider = currentUser ? currentUser.roles.includes('provider') : false

  // pages only render once the selected user is known
  let content
  if (error) {
    content = <ErrorMessage error={error} onRetry={refreshCurrentUser} />
  } else if (!currentUser) {
    content = <Loading text="Loading users..." />
  } else {
    // key: switching user gives every page a fresh start, so nothing from the old user stays
    content = <div key={currentUserId}>{children}</div>
  }

  return (
    <div className="layout">
      <header className="layout__header">
        <div className="layout__top">
          <Link to="/" className="layout__brand">
            CampusShare
          </Link>
          <UserSwitcher />
        </div>
        {currentUser && (
          <p className="layout__user">
            {currentUser.name} - <span className="layout__roles">{currentUser.roles.join(', ')}</span>
          </p>
        )}
        <nav className="layout__nav" aria-label="Main">
          <NavLink end to="/">Discover</NavLink>
          <NavLink to="/favourites">Favourites</NavLink>
          <NavLink to="/bundle">Bundle planner</NavLink>
          <NavLink to="/transactions">Rentals</NavLink>
          <NavLink to="/messages">
            Messages
            {currentUser && <UnreadBadge />}
          </NavLink>
          {isProvider && <NavLink to="/my-listings">My listings</NavLink>}
          <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/profile">Profile</NavLink>
        </nav>
      </header>

      <main className="layout__main">{content}</main>

      <footer className="layout__footer">
        <p>CampusShare - ADA University</p>
      </footer>
    </div>
  )
}
