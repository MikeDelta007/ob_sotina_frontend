'use client'
import { useEffect, useState } from 'react'
import { InputTextarea } from 'primereact/inputtextarea'
import { Alerte, Bouton, Champ, Modal, Tableau, type Colonne } from './ui'
import { useTicketRestaurantStore } from './useTicketRestaurantStore'
import { fmt, datesCochees, type TicketRestaurant } from './types'
import { refreshNotificationCounts } from '@/layout/useNotificationCounts'
import ListeCompacte from '../components/ui/ListeCompacte'

export default function AValiderTab() {
  const { aValider, loading, actionLoadingId, error, fetchAValider, valider, rejeter } = useTicketRestaurantStore()
  const [rejetTarget, setRejetTarget] = useState<TicketRestaurant | null>(null)
  const [motifRejet, setMotifRejet] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => { fetchAValider() }, [])

  const confirmerValider = async (t: TicketRestaurant) => {
    try { await valider(t.id); refreshNotificationCounts() } catch { /* erreur affichée via le store */ }
  }

  const ouvrirRejet = (t: TicketRestaurant) => { setRejetTarget(t); setMotifRejet(''); setErr('') }
  const fermerRejet = () => setRejetTarget(null)

  const confirmerRejet = async () => {
    if (!rejetTarget) return
    if (!motifRejet.trim()) { setErr('Le motif du rejet est requis'); return }
    try {
      await rejeter(rejetTarget.id, motifRejet.trim())
      refreshNotificationCounts()
      fermerRejet()
    } catch {
      setErr('Erreur lors du rejet')
    }
  }

  const colonnes: Colonne<TicketRestaurant>[] = [
    { titre: 'Demandeur', rendu: t => t.creeParNom || t.creePar },
    { titre: 'Motif', rendu: t => t.motifLibelle },
    { titre: 'Date', rendu: t => datesCochees(t) },
    { titre: 'Agents', rendu: t => <ListeCompacte valeurs={t.agentNoms ?? []} /> },
    { titre: 'Montant', rendu: t => fmt(t.montantTotal), alignement: 'droite' },
    {
      titre: 'Actions', alignement: 'centre',
      rendu: t => (
        <div className="flex justify-content-center gap-2">
          <Bouton variante="succes" icone="pi pi-check" chargement={actionLoadingId === t.id} onClick={() => confirmerValider(t)}>Valider</Bouton>
          <Bouton variante="dangerContour" icone="pi pi-times" disabled={actionLoadingId === t.id} onClick={() => ouvrirRejet(t)}>Rejeter</Bouton>
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-column gap-3">
      {error && <Alerte>{error}</Alerte>}

      <Tableau lignes={aValider} colonnes={colonnes} chargement={loading}
        titre="À valider" sousTitre={`${aValider.length} demande(s) en attente de validation`} icone="pi-check-square"
        recherche={t => `${t.creeParNom ?? ''} ${t.creePar} ${(t.agentNoms ?? []).join(' ')}`}
        vide="Aucune demande en attente" />

      <Modal ouvert={!!rejetTarget} titre="Rejeter la demande" onFermer={fermerRejet}
        pied={
          <>
            <Bouton variante="contour" className="flex-1" onClick={fermerRejet}>Annuler</Bouton>
            <Bouton variante="danger" className="flex-1" chargement={actionLoadingId === rejetTarget?.id} onClick={confirmerRejet}>Confirmer le rejet</Bouton>
          </>
        }>
        <div className="flex flex-column gap-3">
          <Champ etiquette="Motif du rejet *">
            <InputTextarea value={motifRejet} onChange={e => setMotifRejet(e.target.value)} rows={3} className="w-full"
              placeholder="Expliquez pourquoi cette demande est rejetée…" autoFocus />
          </Champ>
          {err && <Alerte>{err}</Alerte>}
        </div>
      </Modal>
    </div>
  )
}
