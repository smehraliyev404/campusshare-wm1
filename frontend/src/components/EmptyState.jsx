import './EmptyState.css'

// The request worked but there is nothing to show (e.g. no listings match the filters)
export default function EmptyState({ title, children }) {
  return (
    <section className="empty-state">
      <h2 className="empty-state__title">{title}</h2>
      {children && <div className="empty-state__text">{children}</div>}
    </section>
  )
}
