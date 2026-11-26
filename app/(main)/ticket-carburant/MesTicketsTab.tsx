'use client'
import { useEffect, useState } from 'react'
import { saveAs } from 'file-saver'
import axiosInstance from '@/app/api/axiosInstance'
import { Alerte, Badge, Bouton, Champ, Modal, SelectionUnique, Tableau, CLASSE_INPUT, type Colonne } from '../ticket-restaurant/ui'
import { useTicketCarburantStore } from './useTicketCarburantStore'
import { STATUT_LABEL, type StatutTC, type TicketCarburant } from './types'

const COULEUR_STATUT: Record<StatutTC, 'attente' | 'succes' | 'danger'> = { EN_ATTENTE: 'attente', VALIDEE: 'succes', REJETEE: 'danger' }

export default function MesTicketsTab() {
  const { villes, villesErreur, motifs, mesTickets, loading, error, fetchVilles, fetchMotifs, fetchMesTickets, creer } = useTicketCarburantStore()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [motifId, setMotifId] = useState('')
  const [date, setDate] = useState('')
  // Itinéraire : une ou plusieurs villes après le départ, toujours Dakar (non modifiable).
  const [villeArriveeIds, setVilleArriveeIds] = useState<string[]>([''])
  const [nombreTickets, setNombreTickets] = useState<number | ''>('')
  const dakarId = villes.find(v => v.name === 'Dakar')?.id ?? ''
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  useEffect(() => { fetchVilles(); fetchMotifs(); fetchMesTickets() }, [])

  const openCreate = () => {
    setMotifId(''); setDate(''); setVilleArriveeIds(['']); setNombreTickets(''); setErr(''); setDialogOpen(true)
  }

  const ajouterVille = () => setVilleArriveeIds(ids => [...ids, ''])
  const retirerVille = (index: number) => setVilleArriveeIds(ids => ids.length > 1 ? ids.filter((_, i) => i !== index) : ids)
  const changerVille = (index: number, villeId: string) =>
    setVilleArriveeIds(ids => ids.map((id, i) => i === index ? villeId : id))

  const villeArriveeIdsRemplis = villeArriveeIds.filter(id => id)
  const aUnDoublon = new Set(villeArriveeIdsRemplis).size !== villeArriveeIdsRemplis.length
  const itineraireValide = villeArriveeIds.length > 0 && villeArriveeIds.every(id => id && id !== dakarId) && !aUnDoublon
  const formulaireValide = motifId && date && itineraireValide
    && typeof nombreTickets === 'number' && nombreTickets > 0

  const enregistrer = async () => {
    if (!formulaireValide) {
      setErr(aUnDoublon
        ? 'Une même ville ne peut pas figurer plusieurs fois dans l\'itinéraire'
        : villeArriveeIds.some(id => id === dakarId && id !== '')
        ? "L'itinéraire ne peut pas inclure Dakar, déjà le point de départ"
        : 'Remplissez tous les champs')
      return
    }
    setSubmitting(true)
    try {
      await creer({ motifId, date, villeArriveeIds, nombreTicketsDemande: nombreTickets as number })
      setDialogOpen(false)
    } catch (e: any) {
      setErr(e?.response?.data?.errorMessage ?? e?.response?.data?.message ?? 'Erreur lors de l\'enregistrement')
    } finally {
      setSubmitting(false)
    }
  }

  const telecharger = async (t: TicketCarburant) => {
    setDownloadingId(t.id)
    try {
      const { data } = await axiosInstance.get(`ticket-carburant/${t.id}/fiche.pdf`, { responseType: 'blob' })
      saveAs(data, `demande_carburant_${t.id}.pdf`)
    } finally {
      setDownloadingId(null)
    }
  }

  const colonnes: Colonne<TicketCarburant>[] = [
    { titre: 'Date', rendu: t => new Date(t.date).toLocaleDateString('fr-FR') },
    { titre: 'Trajet', rendu: t => `${t.villeDepartNom} — ${(t.villeArriveeNoms ?? []).join(' — ')}` },
    { titre: 'Motif', rendu: t => t.motifLibelle },
    { titre: 'Demandé', rendu: t => t.nombreTicketsDemande, alignement: 'centre' },
    { titre: 'Accordé', rendu: t => t.nombreTicketsAccorde ?? '—', alignement: 'centre' },
    { titre: 'Statut', rendu: t => <Badge couleur={COULEUR_STATUT[t.statut]}>{STATUT_LABEL[t.statut]}</Badge>, alignement: 'centre' },
    { titre: 'Motif de rejet', rendu: t => t.motifRejet || '—' },
    {
      titre: 'Actions', alignement: 'centre',
      rendu: t => t.statut === 'VALIDEE' && (
        <Bouton chargement={downloadingId === t.id} onClick={() => telecharger(t)}>Télécharger le PDF</Bouton>
      ),
    },
  ]

  return (
    <div>
      <Tableau lignes={mesTickets} colonnes={colonnes} chargement={loading}
        recherche={t => `${STATUT_LABEL[t.statut]} ${t.motifLibelle} ${t.villeDepartNom} ${(t.villeArriveeNoms ?? []).join(' ')}`}
        vide="Aucune demande de carburant"
        entete={<Bouton onClick={openCreate}>+ Nouvelle demande</Bouton>} />

      <Modal ouvert={dialogOpen} titre="Nouvelle demande de carburant" onFermer={() => setDialogOpen(false)}
        pied={
          <>
            <Bouton variante="contour" className="tw-flex-1" onClick={() => setDialogOpen(false)} disabled={submitting}>Annuler</Bouton>
            <Bouton className="tw-flex-1" chargement={submitting} onClick={enregistrer}>Enregistrer</Bouton>
          </>
        }>
        <div className="tw-flex tw-flex-col tw-gap-4">
          <Champ etiquette="Motif du déplacement *">
            <SelectionUnique valeur={motifId} onChange={setMotifId} placeholder="Choisir…"
              options={motifs.map(m => ({ label: m.libelle, value: m.id }))} />
          </Champ>

          <Champ etiquette="Date *">
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className={CLASSE_INPUT} />
          </Champ>

          <Champ etiquette="Ville de départ">
            <input type="text" value="Dakar" disabled className={`${CLASSE_INPUT} tw-bg-gray-100 tw-text-gray-500`} />
          </Champ>

          <Champ etiquette="Itinéraire (ville(s) d'arrivée) *">
            <div className="tw-flex tw-flex-col tw-gap-2">
              {villeArriveeIds.map((villeId, index) => (
                <div key={index} className="tw-flex tw-gap-2">
                  <div className="tw-flex-1">
                    <SelectionUnique valeur={villeId} onChange={v => changerVille(index, v)} placeholder="Choisir…"
                      options={villes.map(v => ({ label: v.name, value: v.id }))}
                      optionsDesactivees={[dakarId, ...villeArriveeIds.filter((id, i) => i !== index && id)]} />
                  </div>
                  {villeArriveeIds.length > 1 && (
                    <Bouton variante="contour" onClick={() => retirerVille(index)}>×</Bouton>
                  )}
                </div>
              ))}
              <Bouton variante="contour" onClick={ajouterVille}>+ Ajouter une ville</Bouton>
            </div>
          </Champ>
          {villesErreur && (
            <span className="tw-text-xs tw-text-red-600">La liste des villes n&apos;a pas pu être chargée.</span>
          )}

          <Champ etiquette="Nombre de tickets demandé *">
            <input type="number" min={1} value={nombreTickets}
              onChange={e => setNombreTickets(e.target.value === '' ? '' : Number(e.target.value))}
              className={CLASSE_INPUT} placeholder="0" />
          </Champ>

          {err && <Alerte>{err}</Alerte>}
          {error && !err && <Alerte>{error}</Alerte>}
        </div>
      </Modal>
    </div>
  )
}
