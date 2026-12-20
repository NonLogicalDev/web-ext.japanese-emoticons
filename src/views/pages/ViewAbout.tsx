import { Link } from 'react-router'
import { version } from '../../../assets/public/manifest.json'

export const EMAboutPage = () => (
  <section className='view-about-page'>
    <section>
      <p>
        This extension puts the whole collection of JapaneseEmoticons.net under your
        fingertips.
      </p>
      <p>Browse the categories and click a kaomoji to copy it to your clipboard.</p>
    </section>
    <hr />
    <section>
      <p>
        With kind kudos to{' '}
        <a href='https://www.japaneseemoticons.me' target='_blank' rel='noreferrer'>
          JapaneseEmoticons.net
        </a>{' '}
        and{' '}
        <a href='https://www.jamieism.com/' target='_blank' rel='noreferrer'>
          Jamieism.com
        </a>{' '}
        for their amazing selection of Japanese Kaomojis.
      </p>
      <p>
        Also thanks to{' '}
        <a
          href='https://github.com/microsoft/vscode-codicons'
          target='_blank'
          rel='noreferrer'
        >
          Microsoft Codicons
        </a>{' '}
        for the interface icons.
      </p>
    </section>
    <hr />
    <footer>
      by{' '}
      <a href='https://github.com/NonLogicalDev' target='_blank' rel='noreferrer'>
        NonLogicalDev
      </a>
      <p>Version {version}</p>
      <Link className='notices-link' to='/about/notices'>
        Notices <span aria-hidden='true'>›</span>
      </Link>
    </footer>
  </section>
)
