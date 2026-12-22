// The same brackets frame each face. Draw the expressions so glyph fallback
// and the user's font settings cannot change the size of a menu row.
const expressions: Record<string, string> = {
  positive_feelings: 'M9 7l2-3 2 3m6 0 2-3 2 3M13 8l3 4 3-4Z',
  neutral_feelings: 'M9 6h4m6 0h4M14 10h4',
  negative_feelings: 'M9 4h4m6 0h4M11 4v6m10-6v6M14 11q2-3 4 0',
  animal_emoticons:
    'M8 4l2-2 2 2m8 0 2-2 2 2M10 7h1m10 0h1M13 9q1 4 3 0 2 4 3 0M7 9l3 1m12 0 3-1',
  action_emoticons: 'M1 4l3 6m24 0 3-6M10 5v2m12-2v2M13 7l3 5 3-5Z',
  situational: 'M10 6h1m8-1 3 1-3 1M14 9q2 3 4 0M29 2v4m-2-2h4',
  miscellaneous_emoticons: 'M9 5l3 1-3 1m11-2 3 1-3 1M13 10l2-1 2 2 2-1',

  custom: 'M9 4v4m-2-2h4m10-2v4m-2-2h4M13 9q3 4 6 0',
  custom_list: 'M9 5h1m10 0h1M13 8q3 4 6 0M27 11h4m-2-2v4',

  // Positive feelings
  smile: 'M10 5v1m12-1v1M12 8q4 6 8 0',
  happy_or_joyful: 'M8 6l2-2 2 2m8 0 2-2 2 2M12 8h8q-4 7-8 0M1 2l3 4m24 0 3-4',
  infatuation_or_love:
    'M9 5l2 2 2-2m6 0 2 2 2-2M14 10q2 2 4 0M16 6c-6-5-1-6 0-4 1-2 6-1 0 4Z',

  // Neutral feelings
  tired: 'M9 6q2 2 4 0m6 0q2 2 4 0M15 10h2M28 2h3l-3 3h3',
  confused: 'M9 6h1m11-1h2M14 10h4M15 3q0-2 2-2 3 1 0 3v1m0 2h.1',
  mellow_or_whatever: 'M9 6h4m6 0h4M13 9q3 3 6 0M1 5h2l1 4m24 0 1-4h2',
  surprised:
    'M9 5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M20 5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M14 11l2-5 2 5Z',
  shy_or_embarassed: 'M9 6l2-2 2 2m6 0 2-2 2 2M14 10h4M8 10l1-2m2 2 1-2m8 2 1-2m2 2 1-2',
  smug: 'M9 5h4m6 0h4M13 9q5 3 7-1',
  worried: 'M9 6l4-2m6 0 4 2M13 11q3-4 6 0M24 8l-1 2q1 2 2 0Z',

  // Negative feelings
  shocked: 'M10 5h1m10 0h1M13 11l3-6 3 6ZM23 1v2m-3-2v2M2 2l-1 3h2l-2 3',
  drained: 'M9 6h4m6 0h4M13 10q1-2 3 0t3 0M2 2v4m28-4v4',
  angry_or_displeased: 'M9 4l4 2m6 0 4-2M11 7h1m8 0h1M13 11l3-2 3 2',
  evil_or_sneaky: 'M9 4l4 2m6 0 4-2M12 8q2 5 4 1 2 4 4-1M5 4L3 1v3m24 0 2-3v3',
  painful: 'M9 4l4 2-4 2m14-4-4 2 4 2M13 11l2-1 1 1 2-1 1 1M2 2v4M.8 4h3',
  sad_or_crying: 'M9 5q2 2 4 0m6 0q2 2 4 0M10 7v4m12-4v4M14 11q2-3 4 0',
  scared: 'M8 10l5-6m6 0 5 6M14 11l2-3 2 3M10 3h1m10 0h1',

  // Animals
  bears: 'M7 3q4-4 5 0m8 0q1-4 5 0M10 6h1m10 0h1M14 7h4m-2 0v4m-2 0h4',
  cats: 'M8 5V1l4 3m8 0 4-3v4M10 6h1m10 0h1M7 8h3m-3 2h3m12-2h3m-3 2h3M13 8q1 4 3 0 2 4 3 0',
  dogs: 'M5 4Q1 1 1 6t3 3m23-5q4-3 4 2t-3 3M10 6h1m10 0h1M14 7h4l-2 2Zm1 3q1 4 2 0',
  'fish_&_sea_creatures': 'M8 4l5 3-5 3ZM13 7q6-7 11 0-5 7-11 0ZM20 6v.5',
  other_animals: 'M10 5Q7-1 11 1l2 3m6 0 2-3q4-2 1 4M11 7h1m8 0h1M14 9l2 2 2-2',
  monkeys:
    'M4 4q-6 3 0 6m24-6q6 3 0 6M10 5h1m10 0h1M12 9a4 2.5 0 1 0 8 0 4 2.5 0 1 0-8 0M15 9h2',
  pigs: 'M9 5h1m12 0h1M11 8q0-3 5-3t5 3-5 3-5-3M14 7.5v1m4-1v1',

  // Actions
  apologizing: 'M2 11V8q1-2 2 0v3m24 0V8q1-2 2 0v3M9 8h4m6 0h4M14 11h4',
  grinning: 'M9 5h4m6 0h4M11 8h10q-5 7-10 0ZM16 8v2',
  'hello_&_goodbye': 'M9 6l2-2 2 2m6 0 2-2 2 2M14 8q2 4 4 0M27 10l4-6M28 1l2 1',
  dancing: 'M1 7l2-3 2 3m22 0 2 3 2-3M9 6l2-2 2 2m6-1 2-2 2 2M14 9l2 2 2-3Z',
  drinking: 'M9 5h4m6 0h4M14 8h4M7 8h5v4H7ZM6 9H5v2h1',
  hiding: 'M12 1v12M15 6h1m6 0h1M16 9q1 3 3 0 2 3 3 0M9 7h3m-3 2h3',
  kissing_and_hugging: 'M9 5h4m6 0h4M15 7q5 1 1 2 4 2-1 2M3 12l5-3m21 3-5-3',
  laughing: 'M9 3l4 2-4 2m14-4-4 2 4 2M12 8h8q-4 8-8 0Z',
  sighing: 'M9 5q2 2 4 0m6 0q2 2 4 0M14 10h3m2 0q2-2 4 0t5 0',
  singing_or_whistling:
    'M8 6l2-2 2 2m6 0 2-2 2 2M14 9a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M29 8V2l2 1M27 9h2',
  sleeping_or_waking: 'M9 6h4m6 0h4M15 9q1-2 2 0t-2 0M23 1h3l-3 3h3M28 7h3l-3 3h3',
  thinking: 'M9 5l3-1m8 2h3M13 9h5m-1 3 5-3m-1 3 2-1',
  winking: 'M9 6l2-2 2 2m6 0h4M13 10h6',
  writing: 'M9 6h4m6 0h4M14 9q2 2 4 0M21 12h9m-7-2 6-7',
  'baka!': 'M9 4l4 3m-4 0 4-3m7 2h3M14 9h5m-4 0q1 6 3 0M29 1v3m0 2v.1',

  // Greetings
  いってきます: 'M9 5h1m11 0h1M13 8q3 6 6 0M26 7h5m-2-2 2 2-2 2',
  いらっしゃい: 'M9 6l2-2 2 2m6 0 2-2 2 2M13 8h6l-3 3ZM1 8l4 2m22 0 4-2',
  いってらっしゃい: 'M9 5h1m11 0h1M13 8l3 3 3-3M1 3l3 5m24 0 3-5M2 1l2 1',
  おかえり: 'M9 6l2-2 2 2m6 0 2-2 2 2M14 8q2 5 4 0M1 10l5-3m25 3-5-3',
  ただいま: 'M9 5h1m11 0h1M13 8q3 6 6 0M1 7h5M3 5 1 7l2 2',
  おやすみ: 'M9 5q2 3 4 0m6 0q2 3 4 0M14 10q2 1 4 0M30 1q-5 3 1 5-3-2-1-5Z',
  さようなら: 'M9 6h1m11 0h1M14 10q2-2 4 0M11 8v2m16-1 4-6M28 1l2 1',

  // Miscellaneous
  dead: 'M9 4l4 4m0-4L9 8m10-4 4 4m0-4-4 4M14 10h4',
  surrender: 'M1 2l4 8m22 0 4-8M9 6h4m6 0h4M14 10h4',
  friends: 'M8 5h.1m6 0h.1m4 0h.1m6 0h.1M9 8q2 3 4 0m6 0q2 3 4 0M13 12l3-2 3 2',
  moustaches: 'M10 5h1m10 0h1M16 9q-2-3-4 0l-3 1q4 3 7-1 3 4 7 1l-3-1q-2-3-4 0Z',
  miscellaneous: 'M9 5h1m10-1 3 2-3 1M13 10q2-3 3 0t3 0',
}

export function CategoryIcon({ category }: { category: string }) {
  const expression = expressions[category]
  if (!expression) return null
  return (
    <svg
      className='category-icon'
      aria-hidden='true'
      width='32'
      height='14'
      viewBox='0 0 32 14'
      fill='none'
      stroke='currentColor'
      strokeWidth='1.5'
      strokeLinecap='round'
      strokeLinejoin='round'
    >
      <path d='M7 1Q2 7 7 13M25 1Q30 7 25 13' />
      <path d={expression} />
    </svg>
  )
}
