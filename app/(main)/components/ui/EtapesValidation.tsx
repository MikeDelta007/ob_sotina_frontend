'use client'
import { useId } from 'react'
import { Tooltip } from 'primereact/tooltip'

export interface EtapeValidation {
  role: string
  nom?: string
  date?: string
  statut: 'valide' | 'rejete' | 'attente'
  motif?: string
}

const ICONE: Record<EtapeValidation['statut'], string> = { valide: 'pi-check', rejete: 'pi-times', attente: 'pi-clock' }
const LIBELLE: Record<EtapeValidation['statut'], string> = { valide: 'Validé', rejete: 'Rejeté', attente: 'En attente' }

const dateFr = (d?: string) => (d ? new Date(d).toLocaleDateString('fr-FR') : '')

// Chaîne de validation affichée dans les listes (expressions de besoin, congés, autorisations
// d'absence), en version compacte : une pastille par étape (vert validé, rouge rejeté, orange
// en attente). Le détail (qui, quand, motif du rejet) est dans l'info-bulle de chaque pastille ;
// le motif d'un rejet est aussi rappelé sous les pastilles (2 lignes au plus) pour rester
// visible sans survol. Styles : .ui-etapes (styles/layout/_ui-theme.scss).
export default function EtapesValidation({ etapes }: { etapes: EtapeValidation[] }) {
  const id = useId().replace(/:/g, '')
  const rejets = etapes.filter(e => e.statut === 'rejete' && e.motif)

  const detail = (e: EtapeValidation) =>
    [`${e.role} : ${LIBELLE[e.statut]}`, e.nom, dateFr(e.date), e.statut === 'rejete' && e.motif ? `Motif : ${e.motif}` : '']
      .filter(Boolean)
      .join('\n')

  if (etapes.length === 0) return <span className="etp-muted">—</span>

  return (
    <div className="ui-etapes">
      <Tooltip target={`.ui-etape-${id}`} position="top" />
      <div className="ui-etapes-frise">
        {etapes.map((e, i) => (
          <span key={i} className={`ui-etape is-${e.statut} ui-etape-${id}`} data-pr-tooltip={detail(e)}>
            <i className={`pi ${ICONE[e.statut]}`} aria-hidden="true" />
            {e.role}
          </span>
        ))}
      </div>
      {rejets.map((e, i) => (
        <div key={i} className="ui-etapes-motif" title={e.motif}>
          <strong>{e.role} :</strong> {e.motif}
        </div>
      ))}
    </div>
  )
}
