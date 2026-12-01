'use client'
import { useEffect, useState } from 'react'
import { saveAs } from 'file-saver'
import { Calendar } from 'primereact/calendar'
import { Dropdown } from 'primereact/dropdown'
import { InputNumber } from 'primereact/inputnumber'
import axiosInstance from '@/app/api/axiosInstance'
import { Alerte, Badge, Bouton, Champ, Modal, Tableau, type Colonne } from '../ticket-restaurant/ui'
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
  const [villeDepartId, setVilleDepartId] = useState('')
  const [villeArriveeId, setVilleArriveeId] = useState('')
  const [nombreTickets, setNombreTickets] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  useEffect(() => { fetchVilles(); fetchMotifs(); fetchMesTickets() }, [])

  const openCreate = () => {
    setMotifId(''); setDate(null); setVilleDepartId(''); setVilleArriveeId(''); setNombreTickets(null); setErr(''); setDialogOpen(true)
  }

  const formulaireValide = motifId && date && villeDepartId && villeArriveeId
    && villeDepartId !== villeArriveeId && nombreTickets != null && nombreTickets > 0

  const enregistrer = async () => {
    if (!formulaireValide || !date || nombreTickets == null) {
      setErr(villeDepartId && villeDepartId === villeArriveeId
        ? 'La ville de départ et la ville d\'arrivée doivent être différentes'
        : 'Remplissez tous les champs')
      return
    }
    setSubmitting(true)
    try {
      await creer({ motifId, date: toIso(date), villeDepartId, villeArriveeId, nombreTicketsDemande: nombreTickets })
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
    { titre: 'Trajet', rendu: t => `${t.villeDepartNom} — ${t.villeArriveeNom}` },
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

  return (
    <div>
      <Tableau lignes={mesTickets} colonnes={colonnes} chargement={loading}
        titre="Mes demandes" sousTitre="Demandes de carburant et leur statut" icone="pi-car"
        recherche={t => `${STATUT_LABEL[t.statut]} ${t.motifLibelle} ${t.villeDepartNom} ${t.villeArriveeNom}`}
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
              <Dropdown value={motifId} onChange={e => setMotifId(e.value)} options={motifs}
                optionLabel="libelle" optionValue="id" placeholder="Choisir…" className="w-full" />
            </Champ>
          </div>
          <div className="col-12 md:col-6">
            <Champ etiquette="Date *">
              <Calendar value={date} onChange={e => setDate((e.value as Date) ?? null)} dateFormat="dd/mm/yy" showIcon className="w-full" />
            </Champ>
          </div>
          <div className="col-12 md:col-6">
            <Champ etiquette="Ville de départ *">
              <Dropdown value={villeDepartId} onChange={e => setVilleDepartId(e.value)} options={villes}
                optionLabel="name" optionValue="id" filter placeholder="Choisir…" className="w-full" />
            </Champ>
          </div>
          <div className="col-12 md:col-6">
            <Champ etiquette="Ville d'arrivée *">
              <Dropdown value={villeArriveeId} onChange={e => setVilleArriveeId(e.value)} options={villes}
                optionLabel="name" optionValue="id" filter placeholder="Choisir…" className="w-full" />
            </Champ>
          </div>
          {villesErreur && (
            <div className="col-12">
              <small className="p-error">La liste des villes n&apos;a pas pu être chargée.</small>
            </div>
          )}
          <div className="col-12 md:col-6">
            <Champ etiquette="Nombre de tickets demandé *">
              <InputNumber value={nombreTickets} onValueChange={e => setNombreTickets(e.value ?? null)} min={1}
                showButtons placeholder="0" className="w-full" inputClassName="w-full" />
            </Champ>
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
