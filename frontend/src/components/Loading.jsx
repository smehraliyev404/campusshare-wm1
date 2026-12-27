import './Loading.css'

// role="status" lets screen readers announce the text without moving focus
export default function Loading({ text = 'Loading...' }) {
  return (
    <p className="loading" role="status">
      {text}
    </p>
  )
}
