import { Link } from 'react-router-dom'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import { updateProfile } from '../api/users.js'
import { formatDate } from '../utils/dates.js'
import ProfileForm from '../components/ProfileForm.jsx'
import './MyProfilePage.css'

export default function MyProfilePage() {
  // the Layout only shows pages once currentUser is loaded, so it is never null here
  const { currentUser, currentUserId, refreshCurrentUser } = useCurrentUser()

  async function handleSave(body) {
    const updatedUser = await updateProfile(currentUserId, body)
    // the header and the user switcher show the name too, so reload them
    refreshCurrentUser()
    return updatedUser
  }

  return (
    <section className="my-profile">
      <h1>My profile</h1>

      <dl className="my-profile__identity">
        <div>
          <dt>Email</dt>
          <dd>{currentUser.email}</dd>
        </div>
        <div>
          <dt>Roles</dt>
          <dd>{currentUser.roles.join(', ')}</dd>
        </div>
        <div>
          <dt>Member since</dt>
          <dd>{formatDate(currentUser.createdAt)}</dd>
        </div>
      </dl>
      <p className="my-profile__note">
        Email and roles are set by the university and can't be changed here.{' '}
        <Link to={'/users/' + currentUserId}>See your public profile</Link>
      </p>

      <ProfileForm user={currentUser} onSave={handleSave} />
    </section>
  )
}
