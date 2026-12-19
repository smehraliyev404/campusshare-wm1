import { Link } from 'react-router-dom'

// Used for unknown URLs and, with a message, for unknown ids (e.g. a deleted listing)
export default function NotFoundPage({ message = 'This page does not exist.' }) {
  return (
    <section>
      <h1>Not found</h1>
      <p>{message}</p>
      <Link to="/">Back to Discover</Link>
    </section>
  )
}
