import { useMessages } from '../../store/settings'
import { Link } from 'react-router'
import { CategoryIcon } from './CategoryIcon'

export function EMViewCategoryList({
  showFavorites,
  categories,
  showIcons,
}: {
  showFavorites: boolean
  categories: { id: string; name: string; icon: string }[]
  showIcons: boolean
}) {
  const t = useMessages()
  return (
    <section className='view-category-list'>
      {showFavorites && (
        <ul className='widget-nav-list personal-categories'>
          <li>
            <Link to='/favorites'>
              <i aria-hidden='true' className='codicon codicon-star-full' />
              {t.favorites}
            </Link>
          </li>
        </ul>
      )}
      <ul className='widget-nav-list library-categories'>
        {categories.map(({ id, name, icon }) => (
          <li key={id}>
            <Link to={id}>
              {showIcons && <CategoryIcon category={icon} />}
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
