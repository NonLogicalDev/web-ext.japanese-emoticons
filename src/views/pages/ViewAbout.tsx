import { useMessages } from '../../store/settings'
import { Link } from 'react-router'
import { version } from '../../../assets/public/manifest.json'

export function EMAboutPage() {
  const t = useMessages()
  return (
    <section className='view-about-page'>
      <section>
        <p>{t.aboutIntro}</p>
        <p>{t.aboutCopy}</p>
      </section>
      <hr />
      <section>
        <p>
          {t.credits(
            <a href='https://www.japaneseemoticons.me' target='_blank' rel='noreferrer'>
              JapaneseEmoticons.net
            </a>,
            <a href='https://www.jamieism.com/' target='_blank' rel='noreferrer'>
              Jamieism.com
            </a>,
          )}
        </p>
        <p>
          {t.iconsCredit(
            <a
              href='https://github.com/microsoft/vscode-codicons'
              target='_blank'
              rel='noreferrer'
            >
              Microsoft Codicons
            </a>,
          )}
        </p>
      </section>
      <hr />
      <footer>
        {t.by}{' '}
        <a href='https://github.com/NonLogicalDev' target='_blank' rel='noreferrer'>
          NonLogicalDev
        </a>
        <p>
          {t.version} {version}
        </p>
        <Link className='notices-link' to='/about/notices'>
          {t.notices} <span aria-hidden='true'>›</span>
        </Link>
      </footer>
    </section>
  )
}
