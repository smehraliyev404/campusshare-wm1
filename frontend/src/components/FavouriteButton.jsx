import { useFavourites } from '../hooks/useFavourites.js'
import './FavouriteButton.css'

export default function FavouriteButton({ listingId }) {
  const { isFavourite, toggleFavourite } = useFavourites()
  const saved = isFavourite(listingId)

  return (
    <button
      type="button"
      className={
        saved
          ? 'favourite-button favourite-button--active'
          : 'favourite-button'
      }
      aria-pressed={saved}
      aria-label={saved ? 'Remove from favourites' : 'Add to favourites'}
      onClick={() => toggleFavourite(listingId)}
    >
      {saved ? 'Saved' : 'Save'}
    </button>
  )
}
