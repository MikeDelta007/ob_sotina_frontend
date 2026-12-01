'use client'
import OuiNonToggle from '@/app/(main)/components/ui/OuiNonToggle'

interface Props {
  checked: boolean
  disabled?: boolean
  onChange: () => void
}

// Interrupteur vert (actif) / rouge (inactif) : alias du composant commun OuiNonToggle.
// Pour une valeur d'une liste, préférer BasculeConfirmee (même interrupteur + confirmation).
export default function SwitchVertRouge({ checked, disabled, onChange }: Props) {
  return <OuiNonToggle value={checked} disabled={disabled} onChange={onChange} ouiLabel="Actif" nonLabel="Inactif" />
}
