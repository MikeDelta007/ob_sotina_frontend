'use client'

interface Props { count: number }

// Même style que le badge du menu latéral (cf. AppMenuitem) — petit cercle rouge avec le
// nombre d'éléments en attente, réutilisé sur les onglets "À valider" pour que le compte soit
// visible sans avoir à rouvrir le menu.
export default function OngletBadge({ count }: Props) {
  if (!count) return null
  return (
    <span className="ui-badge-count">
      {count}
    </span>
  )
}
