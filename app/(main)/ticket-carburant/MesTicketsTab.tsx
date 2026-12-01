'use client'
import { useEffect, useState } from 'react'
import { saveAs } from 'file-saver'
import { Calendar } from 'primereact/calendar'
import { InputNumber } from 'primereact/inputnumber'
import { InputText } from 'primereact/inputtext'
import axiosInstance from '@/app/api/axiosInstance'
import { Alerte, Badge, Bouton, Champ, Modal, SelectionUnique, Tableau, type Colonne } from '../ticket-restaurant/ui'
import { useTicketCarburantStore } from './useTicketCarburantStore'
import { STATUT_LABEL, type StatutTC, type TicketCarburant } from './types'

const COULEUR_STATUT: Record<StatutTC, 'attente' | 'succes' | 'danger'> = { EN_ATTENTE: 'attente', VALIDEE: 'succes', REJETEE: 'danger' }

// Date du calendrier -> "AAAA-MM-JJ" (format attendu par l'API, sans décalage de fuseau).
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export default function MesTicketsTab() {
  const { villes, villesErreur, motifs, mesTickets, loading, error, fetchVilles, fetchMotifs, fetchMesTickets, creer } = useTicketCarburantStore()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [motifId, setMotifId] = useState('')
  const [date, setDate] = useState<Date | null>(null)
  // Itinéraire : une ou plusieurs villes après le départ, toujours Dakar (non modifiable).
  const [villeArriveeIds, setVilleArriveeIds] = useState<string[]>([''])
  const [nombreTickets, setNombreTickets] = useState<number | null>(null)
  const dakarId = villes.find(v => v.name === 'Dakar')?.id ?? ''
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  useEffect(() => { fetchVilles(); fetchMotifs(); fetchMesTickets() }, [])

  const openCreate = () => {
    setMotifId(''); setDate(null); setVilleArriveeIds(['']); setNombreTickets(null); setErr(''); setDialogOpen(true)
  }

  const ajouterVille = () => setVilleArriveeIds(ids => [...ids, ''])
  const retirerVille = (index: number) => setVilleArriveeIds(ids => ids.length > 1 ? ids.filter((_, i) => i !== index) : ids)
  const changerVille = (index: number, villeId: string) =>
    setVilleArriveeIds(ids => ids.map((id, i) => i === index ? villeId : id))

  const villeArriveeIdsRemplis = villeArriveeIds.filter(id => id)
  const aUnDoublon = new Set(villeArriveeIdsRemplis).size !== villeArriveeIdsRemplis.length
  const itineraireValide = villeArriveeIds.length > 0 && villeArriveeIds.every(id => id && id !== dakarId) && !aUnDoublon
  const formulaireValide = motifId && date && itineraireValide && nombreTickets != null && nombreTickets > 0

  const enregistrer = async () => {
    if (!formulaireValide || !date || nombreTickets == null) {
      setErr(aUnDoublon
        ? 'Une même ville ne peut pas figurer plusieurs fois dans l\'itinéraire'
        : villeArriveeIds.some(id => id === dakarId && id !== '')
        ? "L'itinéraire ne peut pas inclure Dakar, déjà le point de départ"
        : 'Remplissez tous les champs')
      return
    }
    setSubmitting(true)
    try {
      await creer({ motifId, date: toIso(date), villeArriveeIds, nombreTicketsDemande: nombreTickets })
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
        <Bouton icone="pi pi-download" chargement={downloadingId === t.id} onClick={() => telecharger(t)}>Télécharger le PDF</Bouton>
      ),
    },
  ]

  const optionsVilles = villes.map(v => ({ label: v.name, value: v.id }))

  return (
    <div>
      <Tableau lignes={mesTickets} colonnes={colonnes} chargement={loading}
        titre="Mes demandes" sousTitre="Demandes de carburant et leur statut" icone="pi-car"
        recherche={t => `${STATUT_LABEL[t.statut]} ${t.motifLibelle} ${t.villeDepartNom} ${(t.villeArriveeNoms ?? []).join(' ')}`}
        vide="Aucune demande de carburant"
        entete={<Bouton icone="pi pi-plus" onClick={openCreate}>Nouvelle demande</Bouton>} />

      <Modal ouvert={dialogOpen} titre="Nouvelle demande de carburant" onFermer={() => setDialogOpen(false)}
        pied={
          <>
            <Bouton variante="contour" className="flex-1" onClick={() => setDialogOpen(false)} disabled={submitting}>Annuler</Bouton>
            <Bouton className="flex-1" chargement={submitting} onClick={enregistrer}>Enregistrer</Bouton>
          </>
        }>
        <div className="grid">
          <div className="col-12 md:col-6">
            <Champ etiquette="Motif du déplacement *">
              <SelectionUnique valeur={motifId} onChange={setMotifId} placeholder="Choisir…"
                options={motifs.map(m => ({ label: m.libelle, value: m.id }))} />
            </Champ>
          </div>
          <div className="col-12 md:col-6">
            <Champ etiquette="Date *">
              <Calendar value={date} onChange={e => setDate((e.value as Date) ?? null)} dateFormat="dd/mm/yy" showIcon className="w-full" />
            </Champ>
          </div>

          <div className="col-12 md:col-6">
            <Champ etiquette="Ville de départ">
              <InputText value="Dakar" disabled className="w-full" />
            </Champ>
          </div>
          <div className="col-12 md:col-6">
            <Champ etiquette="Nombre de tickets demandé *">
              <InputNumber value={nombreTickets} onValueChange={e => setNombreTickets(e.value ?? null)} min={1}
                showButtons placeholder="0" className="w-full" inputClassName="w-full" />
            </Champ>
          </div>

          <div className="col-12">
            <Champ etiquette="Itinéraire (ville(s) d'arrivée) *">
              <div className="flex flex-column gap-2">
                {villeArriveeIds.map((villeId, index) => (
                  <div key={index} className="flex align-items-center gap-2">
                    <span className="ui-badge-count m-0" style={{ background: '#e3f2fd', color: '#1976d2' }}>{index + 1}</span>
                    <div className="flex-1">
                      <SelectionUnique valeur={villeId} onChange={v => changerVille(index, v)} placeholder="Choisir une ville…"
                        options={optionsVilles}
                        optionsDesactivees={[dakarId, ...villeArriveeIds.filter((id, i) => i !== index && id)]} />
                    </div>
                    {villeArriveeIds.length > 1 && (
                      <Bouton variante="dangerContour" icone="pi pi-trash" title="Retirer cette ville" onClick={() => retirerVille(index)} />
                    )}
                  </div>
                ))}
                <div>
                  <Bouton variante="contour" icone="pi pi-plus" onClick={ajouterVille}>Ajouter une ville</Bouton>
                </div>
              </div>
            </Champ>
            {villesErreur && <small className="p-error">La liste des villes n&apos;a pas pu être chargée.</small>}
          </div>

          {(err || error) && (
            <div className="col-12">
              {err ? <Alerte>{err}</Alerte> : <Alerte>{error}</Alerte>}
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}
