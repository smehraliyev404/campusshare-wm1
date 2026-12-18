import { useCurrentUser } from './hooks/useCurrentUser.js'

function App() {
  const { users, currentUser, loading, error } = useCurrentUser()

  return (
    <main>
      <h1>CampusShare</h1>
      <p>Lend, borrow and rent university resources.</p>
      {loading && <p>Loading users…</p>}
      {error && <p role="alert">{error.message}</p>}
      {currentUser && (
        <p>
          Signed in as {currentUser.name} ({currentUser.roles.join(', ')}) · {users.length} users
        </p>
      )}
    </main>
  )
}

export default App
