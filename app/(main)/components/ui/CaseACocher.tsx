'use client'
import { Checkbox } from 'primereact/checkbox'

interface Props {
  id: string
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
}

// Case à cocher avec libellé cliquable (Checkbox PrimeReact, thème commun).
export default function CaseACocher({ id, checked, onChange, label, disabled }: Props) {
  return (
    <div className="flex align-items-center gap-2">
      <Checkbox inputId={id} checked={checked} disabled={disabled} onChange={e => onChange(!!e.checked)} />
      <label htmlFor={id} className={`text-sm select-none ${disabled ? 'opacity-50 cursor-auto' : 'cursor-pointer'}`}>{label}</label>
    </div>
  )
}
