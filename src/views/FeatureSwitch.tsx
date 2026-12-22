type FeatureSwitchProps = {
  name: string
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function FeatureSwitch({
  name,
  label,
  description,
  checked,
  onChange,
}: FeatureSwitchProps) {
  return (
    <label className='feature-switch'>
      {label}
      <i
        className='codicon codicon-info'
        aria-hidden='true'
        title={description}
        onClick={(event) => event.preventDefault()}
      />
      <span id={name + '-help'} hidden>
        {description}
      </span>
      <input
        role='switch'
        type='checkbox'
        name={name}
        aria-describedby={name + '-help'}
        aria-checked={checked}
        checked={checked}
        onChange={({ target }) => onChange(target.checked)}
      />
    </label>
  )
}
