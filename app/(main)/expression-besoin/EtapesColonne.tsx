'use client'
import EtapesValidation from '../components/ui/EtapesValidation'
import { tracesEb, type ExpressionBesoin } from './types'

interface Props {
  eb: ExpressionBesoin
  // Le créateur est généralement déjà affiché dans sa propre colonne (Demandeur) —
  // on ne le réaffiche pas ici par défaut pour ne pas dupliquer l'info.
  avecCreateur?: boolean
}

// Chaîne de validation d'une expression de besoin dans les listes (pastilles compactes
// communes, voir components/ui/EtapesValidation) — visible par toutes les parties concernées
// (créateur, bénéficiaire, CSA, Directeur).
export default function EtapesColonne({ eb, avecCreateur = false }: Props) {
  return <EtapesValidation etapes={tracesEb(eb).filter(e => avecCreateur || e.role !== 'Créateur')} />
}
