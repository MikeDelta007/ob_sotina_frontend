'use client'

import { Tooltip } from 'primereact/tooltip'
import { useId } from 'react'

// Liste de valeurs dans une cellule de tableau, de longueur variable (agents, véhicules,
// régions…) : les premières sont affichées en petites pastilles, le reste est résumé par
// une pastille « +N » dont l'info-bulle donne la liste complète. Évite les lignes géantes.
//   <ListeCompacte valeurs={m.lignes.map(l => l.agentNom)} />
export default function ListeCompacte({ valeurs, max = 3, vide = '—' }: { valeurs: (string | null | undefined)[]; max?: number; vide?: string }) {
  const id = useId().replace(/:/g, '')
  const liste = valeurs.filter((v): v is string => !!v && !!v.trim())
  if (liste.length === 0) return <span className="etp-muted">{vide}</span>

  const visibles = liste.slice(0, max)
  const reste = liste.length - visibles.length

  return (
    <span className="ui-liste-compacte">
      {visibles.map((v, i) => (
        <span key={`${v}-${i}`} className="ui-liste-compacte-item" title={v}>{v}</span>
      ))}
      {reste > 0 && (
        <>
          <Tooltip target={`.ui-liste-plus-${id}`} position="top" />
          <span className={`ui-liste-compacte-plus ui-liste-plus-${id}`} data-pr-tooltip={liste.join('\n')}>+{reste}</span>
        </>
      )}
    </span>
  )
}
