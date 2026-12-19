import { useCurrentUser } from '../hooks/useCurrentUser.js'
import './UserSwitcher.css'

// Simulated sign-in: pick any seeded user (no passwords in this project)
export default function UserSwitcher() {
  const { users, currentUserId, selectUser } = useCurrentUser()

  return (
    <div className="user-switcher">
      <label htmlFor="user-switcher-select" className="user-switcher__label">
        Acting as
      </label>
      <select
        id="user-switcher-select"
        className="user-switcher__select"
        value={currentUserId || ''}
        onChange={(event) => selectUser(event.target.value)}
      >
        {users.map((user) => (
          <option key={user.id} value={user.id}>
            {user.name}
          </option>
        ))}
      </select>
    </div>
  )
}
