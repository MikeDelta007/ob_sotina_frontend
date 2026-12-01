'use client'
import { MotifsAdmin } from '../ticket-restaurant/ui'
import { useTicketCarburantStore } from './useTicketCarburantStore'

export default function MotifsTab() {
  const { motifsAdmin, fetchMotifsAdmin, creerMotif, modifierMotif, supprimerMotif } = useTicketCarburantStore()
  return (
    <MotifsAdmin titre="Motifs — Tickets carburant" sousTitre="Liste des motifs proposés à la création d'une demande de tickets carburant."
      motifs={motifsAdmin} fetchMotifs={fetchMotifsAdmin}
      onCreer={creerMotif} onModifier={modifierMotif} onSupprimer={supprimerMotif} />
  )
}
