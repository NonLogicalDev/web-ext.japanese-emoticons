import { Link } from 'react-router'
import { CategoryIcon } from './CategoryIcon'
import { displayName } from '../../store/emoji'

export function EMViewCategoryList({
  categories,
  showIcons,
}: {
  categories: string[]
  showIcons: boolean
}) {
  return (
    <section className='view-category-list'>
      <ul className='widget-nav-list'>
        {categories.map((key) => (
          <li key={key}>
            <Link to={key}>
              {showIcons && <CategoryIcon category={key} />}
              {displayName(key)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
