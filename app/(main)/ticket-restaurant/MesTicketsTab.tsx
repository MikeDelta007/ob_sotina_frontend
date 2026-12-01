'use client'
import { useEffect, useState } from 'react'
import { saveAs } from 'file-saver'
import { Dropdown } from 'primereact/dropdown'
import { MultiSelect } from 'primereact/multiselect'
import axiosInstance from '@/app/api/axiosInstance'
import { Alerte, Badge, Bouton, Champ, Modal, Tableau, type Colonne } from './ui'
import { useTicketRestaurantStore } from './useTicketRestaurantStore'
import { fmt, datesCochees, MONTANT_PAR_JOUR, STATUT_LABEL, type StatutTR, type TicketRestaurant } from './types'

const COULEUR_STATUT: Record<StatutTR, 'attente' | 'succes' | 'danger'> = { EN_ATTENTE: 'attente', VALIDEE: 'succes', REJETEE: 'danger' }
const AUJOURDHUI = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

export default function MesTicketsTab() {
  const { mesAgents, agentsErreur, motifs, mesTickets, loading, error, fetchMesAgents, fetchMotifs, fetchMesTickets, creer } = useTicketRestaurantStore()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [motifId, setMotifId] = useState('')
  const [agentIds, setAgentIds] = useState<string[]>([])
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  useEffect(() => { fetchMesAgents(); fetchMotifs(); fetchMesTickets() }, [])

  const openCreate = () => {
    setMotifId(''); setAgentIds([]); setErr(''); setDialogOpen(true)
  }

  const montantTotal = MONTANT_PAR_JOUR * agentIds.length
  const formulaireValide = !!motifId && agentIds.length > 0

  const enregistrer = async () => {
    if (!formulaireValide) { setErr('Choisissez un motif et au moins un agent'); return }
    setSubmitting(true)
    try {
      await creer({ motifId, agentIds })
      setDialogOpen(false)
    } catch (e: any) {
      setErr(e?.response?.data?.errorMessage ?? e?.response?.data?.message ?? 'Erreur lors de l\'enregistrement')
    } finally {
      setSubmitting(false)
    }
  }

  const telecharger = async (t: TicketRestaurant) => {
    setDownloadingId(t.id)
    try {
      const { data } = await axiosInstance.get(`ticket-restaurant/${t.id}/liste.pdf`, { responseType: 'blob' })
      saveAs(data, `tickets_restaurant_${t.id}.pdf`)
    } finally {
      setDownloadingId(null)
    }
  }

  const colonnes: Colonne<TicketRestaurant>[] = [
    { titre: 'Motif', rendu: t => t.motifLibelle },
    { titre: 'Date', rendu: t => datesCochees(t) },
    { titre: 'Agents', rendu: t => `${t.agentNoms?.length ?? 0} agent(s)`, alignement: 'centre' },
    { titre: 'Montant', rendu: t => fmt(t.montantTotal), alignement: 'droite' },
    { titre: 'Statut', rendu: t => <Badge couleur={COULEUR_STATUT[t.statut]}>{STATUT_LABEL[t.statut]}</Badge>, alignement: 'centre' },
    { titre: 'Motif de rejet', rendu: t => t.motifRejet || '—' },
    {
      titre: 'Actions', alignement: 'centre',
      rendu: t => t.statut === 'VALIDEE' && (
        <Bouton icone="pi pi-download" chargement={downloadingId === t.id} onClick={() => telecharger(t)}>Télécharger le PDF</Bouton>
      ),
    },
  ]

  const agentsOptions = mesAgents.map(a => ({ label: `${a.lastname ?? ''} ${a.firstname ?? ''}`.trim(), value: a.id }))

  return (
    <div>
      <Tableau lignes={mesTickets} colonnes={colonnes} chargement={loading}
        titre="Mes demandes" sousTitre="Demandes de tickets restaurant et leur statut" icone="pi-ticket"
        recherche={t => `${STATUT_LABEL[t.statut]} ${t.motifLibelle ?? ''} ${t.motifRejet ?? ''} ${(t.agentNoms ?? []).join(' ')}`}
        vide="Aucune demande de tickets restaurant"
        entete={<Bouton icone="pi pi-plus" onClick={openCreate}>Nouvelle demande</Bouton>} />

      <Modal ouvert={dialogOpen} titre="Nouvelle demande de tickets restaurant" onFermer={() => setDialogOpen(false)}
        pied={
          <>
            <Bouton variante="contour" className="flex-1" onClick={() => setDialogOpen(false)} disabled={submitting}>Annuler</Bouton>
            <Bouton className="flex-1" chargement={submitting} onClick={enregistrer}>Enregistrer</Bouton>
          </>
        }>
        <div className="flex flex-column gap-3">
          <Alerte type="info">
            Demande pour aujourd&apos;hui, <strong>{AUJOURDHUI}</strong>.
          </Alerte>

          <Champ etiquette="Motif *">
            <Dropdown value={motifId} onChange={e => setMotifId(e.value)} options={motifs}
              optionLabel="libelle" optionValue="id" placeholder="Choisir…" className="w-full" />
          </Champ>

          <Champ etiquette="Agents * (tout le personnel)">
            <MultiSelect value={agentIds} onChange={e => setAgentIds(e.value)} options={agentsOptions}
              display="chip" filter placeholder={agentsErreur ? 'Liste indisponible' : 'Choisir les agents…'} className="w-full" />
            {agentsErreur && (
              <small className="p-error">
                La liste des agents n&apos;a pas pu être chargée (vérifiez que le backend est à jour et redémarré).
              </small>
            )}
          </Champ>

          {agentIds.length > 0 && (
            <div className="etp-total">
              <span>{fmt(MONTANT_PAR_JOUR)} × {agentIds.length} agent(s)</span>
              <strong>{fmt(montantTotal)}</strong>
            </div>
          )}

          {err && <Alerte>{err}</Alerte>}
          {error && !err && <Alerte>{error}</Alerte>}
        </div>
      </Modal>
    </div>
  )
}
