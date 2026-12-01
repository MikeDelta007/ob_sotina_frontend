'use client'
import { useContext, useEffect, useState } from 'react'
import { InputNumber } from 'primereact/inputnumber'
import { InputTextarea } from 'primereact/inputtextarea'
import { UserContext } from '@/app/userContext'
import { aUnDesRoles } from '@/app/rolesUtilisateur'
import { Alerte, Bouton, Champ, Modal, Tableau, type Colonne } from '../ticket-restaurant/ui'
import { useTicketCarburantStore } from './useTicketCarburantStore'
import type { TicketCarburant } from './types'
import { refreshNotificationCounts } from '@/layout/useNotificationCounts'

export default function AValiderTab() {
  const { aValider, loading, actionLoadingId, error, fetchAValider, valider, rejeter } = useTicketCarburantStore()
  const { user } = useContext(UserContext)
  const estDirecteur = aUnDesRoles(user, ['DIRECTEUR', 'ASSISTANTE_DIRECTEUR'])

  const [validerTarget, setValiderTarget] = useState<TicketCarburant | null>(null)
  const [nombreAccorde, setNombreAccorde] = useState<number | null>(null)
  const [rejetTarget, setRejetTarget] = useState<TicketCarburant | null>(null)
  const [motifRejet, setMotifRejet] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => { fetchAValider() }, [])

  const validerDirect = async (t: TicketCarburant) => {
    try { await valider(t.id); refreshNotificationCounts() } catch { /* erreur affichée via le store */ }
  }

  const ouvrirValiderDirecteur = (t: TicketCarburant) => {
    setValiderTarget(t); setNombreAccorde(t.nombreTicketsDemande); setErr('')
  }
  const fermerValider = () => setValiderTarget(null)
  const confirmerValiderDirecteur = async () => {
    if (!validerTarget) return
    if (!nombreAccorde || nombreAccorde <= 0) { setErr('Le nombre de tickets accordé est requis'); return }
    try {
      await valider(validerTarget.id, nombreAccorde)
      refreshNotificationCounts()
      fermerValider()
    } catch {
      setErr('Erreur lors de la validation')
    }
  }

  const ouvrirRejet = (t: TicketCarburant) => { setRejetTarget(t); setMotifRejet(''); setErr('') }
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

  const colonnes: Colonne<TicketCarburant>[] = [
    { titre: 'Demandeur', rendu: t => t.creeParNom || t.creePar },
    { titre: 'Division', rendu: t => t.divisionLibelle || '—' },
    { titre: 'Date', rendu: t => new Date(t.date).toLocaleDateString('fr-FR') },
    { titre: 'Trajet', rendu: t => `${t.villeDepartNom} — ${(t.villeArriveeNoms ?? []).join(' — ')}` },
    { titre: 'Motif', rendu: t => t.motifLibelle },
    { titre: 'Demandé', rendu: t => t.nombreTicketsDemande, alignement: 'centre' },
    {
      titre: 'Actions', alignement: 'centre',
      rendu: t => (
        <div className="flex justify-content-center gap-2">
          <Bouton variante="succes" icone="pi pi-check" chargement={actionLoadingId === t.id}
            onClick={() => (estDirecteur ? ouvrirValiderDirecteur(t) : validerDirect(t))}>
            Valider
          </Bouton>
          <Bouton variante="dangerContour" icone="pi pi-times" disabled={actionLoadingId === t.id}
            onClick={() => ouvrirRejet(t)}>
            Rejeter
          </Bouton>
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-column gap-3">
      {error && <Alerte>{error}</Alerte>}

      <Tableau lignes={aValider} colonnes={colonnes} chargement={loading}
        titre="À valider" sousTitre={`${aValider.length} demande(s) en attente de votre validation`} icone="pi-check-square"
        recherche={t => `${t.creeParNom ?? ''} ${t.creePar} ${t.motifLibelle} ${t.villeDepartNom} ${(t.villeArriveeNoms ?? []).join(' ')}`}
        vide="Aucune demande en attente" />

      <Modal ouvert={!!validerTarget} titre="Valider la demande de carburant" onFermer={fermerValider}
        pied={
          <>
            <Bouton variante="contour" className="flex-1" onClick={fermerValider}>Annuler</Bouton>
            <Bouton variante="succes" className="flex-1" chargement={actionLoadingId === validerTarget?.id} onClick={confirmerValiderDirecteur}>
              Confirmer la validation
            </Bouton>
          </>
        }>
        <div className="flex flex-column gap-3">
          <Alerte type="info">
            {validerTarget?.nombreTicketsDemande} ticket(s) demandé(s) pour le trajet {validerTarget?.villeDepartNom} — {(validerTarget?.villeArriveeNoms ?? []).join(' — ')}.
          </Alerte>
          <Champ etiquette="Nombre de tickets accordé *">
            <InputNumber value={nombreAccorde} onValueChange={e => setNombreAccorde(e.value ?? null)} min={1}
              showButtons className="w-full" inputClassName="w-full" />
          </Champ>
          {err && <Alerte>{err}</Alerte>}
        </div>
      </Modal>

      <Modal ouvert={!!rejetTarget} titre="Rejeter la demande" onFermer={fermerRejet}
        pied={
          <>
            <Bouton variante="contour" className="flex-1" onClick={fermerRejet}>Annuler</Bouton>
            <Bouton variante="danger" className="flex-1" chargement={actionLoadingId === rejetTarget?.id} onClick={confirmerRejet}>
              Confirmer le rejet
            </Bouton>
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
