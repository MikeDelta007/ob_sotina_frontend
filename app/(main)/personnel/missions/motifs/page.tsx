'use client'
import ProtectedRoute from '@/layout/ProtectedRoute'
import { MotifsAdmin } from '../../../ticket-restaurant/ui'
import { useMissionStore } from '../../useMissionStore'

function MotifsMissionContent() {
  const { motifsAdmin, fetchMotifsAdmin, creerMotif, modifierMotif, supprimerMotif } = useMissionStore()
  return (
    <MotifsAdmin titre="Motifs — Ordres de mission" sousTitre="Liste des motifs proposés à la création d'un ordre de mission."
      motifs={motifsAdmin} fetchMotifs={fetchMotifsAdmin}
      onCreer={creerMotif} onModifier={modifierMotif} onSupprimer={supprimerMotif} />
  )
}

export default function MotifsMissionPage() {
  return (
    <ProtectedRoute allowedRoles={['ADMIN', 'CSA', 'DIRECTEUR']}>
      <MotifsMissionContent />
    </ProtectedRoute>
  )
}
