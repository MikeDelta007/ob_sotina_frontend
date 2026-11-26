'use client'
import { aUnDesRoles } from '@/app/rolesUtilisateur'
import { useContext, useEffect, useRef, useState } from 'react'
import { saveAs } from 'file-saver'
import ProtectedRoute from '@/layout/ProtectedRoute'
import { UserContext } from '@/app/userContext'
import axiosInstance from '@/app/api/axiosInstance'
import { TabPanel, TabView } from 'primereact/tabview'
import { DataTable } from 'primereact/datatable'
import { Column } from 'primereact/column'
import { Button } from 'primereact/button'
import { Dialog } from 'primereact/dialog'
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog'
import { Calendar } from 'primereact/calendar'
import { Dropdown } from 'primereact/dropdown'
import { InputText } from 'primereact/inputtext'
import { InputTextarea } from 'primereact/inputtextarea'
import { Tag } from 'primereact/tag'
import { Message } from 'primereact/message'
import { Toast } from 'primereact/toast'
import { useAbsenceStore } from './useAbsenceStore'
import { refreshNotificationCounts, useNotificationCounts } from '@/layout/useNotificationCounts'
import OngletBadge from '@/layout/OngletBadge'
import { TOUS_ROLES, fmtStatutAbsence, fmtTypePersonnel, type DemandeAbsence, type StatutAbsence, type TypePersonnel, type TypeAbsence } from './types'

const statutSeverity: Record<StatutAbsence, 'warning' | 'success' | 'danger' | 'info'> = {
  EN_ATTENTE_CHEF: 'warning',
  EN_ATTENTE_CSA: 'warning',
  EN_ATTENTE_DIRECTEUR: 'warning',
  VALIDEE: 'success',
  REJETEE: 'danger',
  ANNULEE: 'danger',
}

const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// Détail complet de la chaîne de validation, affiché directement dans les listes (pas
// seulement dans un dialogue) : qui a validé ou rejeté à chaque étape, et pourquoi en cas de
// rejet — visible par toutes les parties concernées (agent, chef, CSA, directeur). Un rejet du
// chef ou du CSA n'arrête pas la chaîne — il reste visible ici comme avis, la décision finale
// appartient au Directeur.
const etapeLigne = (label: string, valide?: boolean, rejete?: boolean, par?: string, motif?: string) => {
  if (!valide && !rejete) return null
  return (
    <div key={label} className="text-xs">
      <span className="font-medium">{label}</span> : {valide
        ? <span className="text-green-600 font-medium">Validé</span>
        : <span className="text-red-600 font-medium">Rejeté</span>}
      {par ? ` (${par})` : ''}
      {rejete && motif && <div className="text-red-500">Motif : {motif}</div>}
    </div>
  )
}
const etapesBody = (d: DemandeAbsence) => (
  <div className="flex flex-column gap-1">
    {etapeLigne('Chef', d.validationChef, d.rejetChef, d.validateurChefNom ?? d.validateurChef, d.motifRejetChef)}
    {etapeLigne('CSA', d.validationCsa, d.rejetCsa, d.validateurCsaNom ?? d.validateurCsa, d.motifRejetCsa)}
    {etapeLigne('Directeur', d.validationDirecteur, !d.validationDirecteur && d.statut === 'REJETEE', d.validateurDirecteurNom ?? d.rejeteParNom ?? d.validateurDirecteur ?? d.rejetePar, d.motifRejet)}
  </div>
)

function MesDemandesTab({ type }: { type: TypeAbsence }) {
  const toast = useRef<Toast>(null)
  const { user } = useContext(UserContext)
  const { mesDemandes, loading, actionLoadingId, error, fetchMesDemandes, creer, modifier, supprimer, clearError } = useAbsenceStore()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<DemandeAbsence | null>(null)
  const [dateDebut, setDateDebut] = useState<Date | null>(null)
  const [dateFin, setDateFin] = useState<Date | null>(null)
  const [motif, setMotif] = useState('')
  const [soldeConges, setSoldeConges] = useState<number | null>(null)
  const [motifsOptions, setMotifsOptions] = useState<{ id: string; libelle: string }[]>([])
  const [globalFilter, setGlobalFilter] = useState('')

  // Comme pour les expressions de besoin : chef de service (agents de sa division) ou
  // CSA/Directeur/Assistante Directeur (tout agent) peuvent créer une demande pour un agent au
  // lieu d'eux-mêmes — case « Moi-même » toujours visible et cochée par défaut, la liste
  // d'agents n'apparaît que si on la décoche (liste vide si personne sous sa responsabilité).
  const [agents, setAgents] = useState<Agent[]>([])
  const [beneficiaireMoiMeme, setBeneficiaireMoiMeme] = useState(true)
  const [beneficiaireId, setBeneficiaireId] = useState('')

  useEffect(() => { fetchMesDemandes(type) }, [type])

  useEffect(() => {
    if (type !== 'AUTORISATION') return
    axiosInstance.get('demande-absence/motifs').then(({ data }) => setMotifsOptions(data)).catch(() => {})
  }, [type])

  useEffect(() => {
    axiosInstance.get('personnel/mes-agents').then(({ data }) => setAgents(data)).catch(() => setAgents([]))
  }, [])

  const chargerSolde = (moiMeme: boolean, idBeneficiaire: string) => {
    if (type !== 'CONGE') return
    if (moiMeme) {
      axiosInstance.get('profile/me').then(({ data }) =>
        setSoldeConges(data.personnel?.soldeDisponible ?? data.personnel?.soldeConges ?? null)
      ).catch(() => {})
      return
    }
    const agent = agents.find(a => a.id === idBeneficiaire)
    setSoldeConges(agent?.soldeDisponible ?? agent?.soldeConges ?? null)
  }
  useEffect(() => { chargerSolde(beneficiaireMoiMeme, beneficiaireId) }, [type])

  const openCreate = () => {
    setEditing(null)
    setDateDebut(null); setDateFin(null); setMotif(''); setBeneficiaireMoiMeme(true); setBeneficiaireId(''); clearError()
    chargerSolde(true, '')
    setDialogOpen(true)
  }

  // Modification/suppression réservées au créateur de la demande, tant qu'aucun validateur
  // (chef, CSA, Directeur) ne s'est encore prononcé — même règle que côté backend.
  const peutModifier = (d: DemandeAbsence) =>
    d.creePar === user?.login && !d.validationChef && !d.rejetChef && !d.validationCsa && !d.rejetCsa && !d.validationDirecteur

  const openEdit = (d: DemandeAbsence) => {
    setEditing(d)
    const moiMeme = d.demandeurId === user?.personnel?.id
    setDateDebut(new Date(d.dateDebut)); setDateFin(new Date(d.dateFin)); setMotif(d.motif ?? '')
    setBeneficiaireMoiMeme(moiMeme); setBeneficiaireId(moiMeme ? '' : d.demandeurId)
    clearError()
    chargerSolde(moiMeme, moiMeme ? '' : d.demandeurId)
    setDialogOpen(true)
  }

  const confirmSupprimer = (d: DemandeAbsence) => {
    confirmDialog({
      message: `Confirmez-vous la suppression de cette demande ?`,
      header: 'Confirmation',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      acceptClassName: 'p-button-danger',
      rejectLabel: 'Annuler',
      accept: async () => {
        try {
          await supprimer(d.id, type)
          toast.current?.show({ severity: 'success', summary: 'Office du Bac', detail: 'Demande supprimée', life: 4000 })
        } catch { /* error déjà affiché via le store */ }
      },
    })
  }

  const basculerMoiMeme = (moiMeme: boolean) => {
    setBeneficiaireMoiMeme(moiMeme); setBeneficiaireId(''); setDateDebut(null); setDateFin(null)
    chargerSolde(moiMeme, '')
  }

  const choisirBeneficiaire = (id: string) => {
    setBeneficiaireId(id); setDateDebut(null); setDateFin(null)
    chargerSolde(false, id)
  }

  // Diff en jours calendaires sur les composants Y/M/D (normalisés en UTC) plutôt que sur les
  // millisecondes brutes des objets Date, pour ne pas dépendre de leur heure exacte.
  const nombreJoursDemandes = dateDebut && dateFin
    ? Math.round((Date.UTC(dateFin.getFullYear(), dateFin.getMonth(), dateFin.getDate())
        - Date.UTC(dateDebut.getFullYear(), dateDebut.getMonth(), dateDebut.getDate())) / 86400000) + 1
    : 0
  const depasseSolde = type === 'CONGE' && soldeConges != null && nombreJoursDemandes > soldeConges

  // Pour un congé, la date de fin ne peut pas dépasser le solde restant à partir de la date de
  // début — les jours au-delà apparaissent grisés dans le calendrier. Construit à partir des
  // composants calendaires (pas d'arithmétique sur les millisecondes, fragile) et fixé à la fin
  // de journée (23:59:59) pour que le dernier jour autorisé reste bien sélectionnable, même si
  // le composant compare les bornes de façon stricte.
  const maxDateFin = type === 'CONGE' && dateDebut && soldeConges != null
    ? new Date(dateDebut.getFullYear(), dateDebut.getMonth(), dateDebut.getDate() + (soldeConges - 1), 23, 59, 59, 999)
    : undefined

  const motifValide = type === 'AUTORISATION' ? !!motif.trim() : true
  const beneficiaireValide = beneficiaireMoiMeme || !!beneficiaireId

  const submit = async () => {
    if (!dateDebut || !dateFin || !motifValide || !beneficiaireValide || depasseSolde) return
    try {
      const payload = {
        type, dateDebut: toIso(dateDebut), dateFin: toIso(dateFin), motif: motif.trim(),
        beneficiaireId: beneficiaireMoiMeme ? undefined : beneficiaireId,
      }
      if (editing) {
        await modifier(editing.id, payload)
        toast.current?.show({ severity: 'success', summary: 'Office du Bac', detail: 'Demande modifiée avec succès', life: 4000 })
      } else {
        await creer(payload)
        toast.current?.show({ severity: 'success', summary: 'Office du Bac', detail: 'Demande envoyée avec succès', life: 4000 })
      }
      setDialogOpen(false)
      chargerSolde(beneficiaireMoiMeme, beneficiaireId)
    } catch { /* error déjà affiché via le store */ }
  }

  const statutBody = (d: DemandeAbsence) => <Tag severity={statutSeverity[d.statut]} value={fmtStatutAbsence(d.statut)} />
  const dateBody = (d: DemandeAbsence) => (
    <span>{new Date(d.dateDebut).toLocaleDateString('fr-FR')} → {new Date(d.dateFin).toLocaleDateString('fr-FR')}</span>
  )
  const actionsBody = (d: DemandeAbsence) => {
    if (!peutModifier(d)) return null
    return (
      <div className="flex gap-2 justify-content-center">
        <Button icon="pi pi-pencil" rounded outlined size="small" onClick={() => openEdit(d)} />
        <Button icon="pi pi-trash" rounded outlined severity="danger" size="small"
          loading={actionLoadingId === d.id} onClick={() => confirmSupprimer(d)} />
      </div>
    )
  }

  return (
    <div>
      <Toast ref={toast} />
      <ConfirmDialog />
      <div className="flex justify-content-between align-items-center mb-3">
        <span className="text-color-secondary">
          {type === 'CONGE' && soldeConges != null ? `Solde de congés restant : ${soldeConges} jour(s)` : ''}
        </span>
        <Button label="Nouvelle demande" icon="pi pi-plus" onClick={openCreate} />
      </div>

      <DataTable value={mesDemandes} loading={loading} paginator rows={10} rowsPerPageOptions={[10, 25, 50]}
        emptyMessage={type === 'CONGE' ? 'Aucune demande de congés' : "Aucune demande d'autorisation d'absence"} responsiveLayout="scroll"
        globalFilter={globalFilter} globalFilterFields={['motif', 'motifRejet', 'motifRejetChef', 'motifRejetCsa', 'statut']}
        header={
          <div className="flex justify-content-end">
            <span className="p-input-icon-left">
              <i className="pi pi-search" />
              <InputText value={globalFilter} onChange={e => setGlobalFilter(e.target.value)} placeholder="Rechercher…" />
            </span>
          </div>
        }>
        <Column header="Pour" field="demandeurNom" />
        <Column header="Période" body={dateBody} />
        <Column header="Jours" field="nombreJours" />
        {type === 'AUTORISATION' && <Column header="Motif" field="motif" />}
        <Column header="Statut" body={statutBody} />
        <Column header="Étapes" body={etapesBody} />
        <Column header="Actions" body={actionsBody} />
      </DataTable>

      <Dialog header={
        editing
          ? (type === 'CONGE' ? 'Modifier la demande de congés' : "Modifier la demande d'autorisation d'absence")
          : (type === 'CONGE' ? 'Nouvelle demande de congés' : "Nouvelle demande d'autorisation d'absence")
      } visible={dialogOpen}
        onHide={() => setDialogOpen(false)} style={{ width: '30rem' }} draggable={false}
        footer={
          <div className="flex gap-2">
            <Button label="Annuler" outlined className="flex-1" onClick={() => setDialogOpen(false)} />
            <Button label={loading ? 'Envoi…' : (editing ? 'Enregistrer' : 'Envoyer')} className="flex-1" loading={loading}
              disabled={!dateDebut || !dateFin || !motifValide || !beneficiaireValide || depasseSolde} onClick={submit} />
          </div>
        }>
        <div className="flex flex-column gap-3">
          <label className="tw-flex tw-cursor-pointer tw-items-center tw-gap-2 tw-text-sm tw-text-gray-700">
            <input type="checkbox" className="tw-h-4 tw-w-4 tw-accent-blue-600" checked={beneficiaireMoiMeme}
              onChange={e => basculerMoiMeme(e.target.checked)} />
            Moi-même
          </label>
          {!beneficiaireMoiMeme && (
            <div className="field">
              <label className="block text-sm font-medium mb-1">Pour qui ?</label>
              <select value={beneficiaireId} onChange={e => choisirBeneficiaire(e.target.value)}
                className="tw-w-full tw-rounded-lg tw-border tw-border-gray-300 tw-bg-white tw-px-3 tw-py-2 tw-text-sm tw-text-gray-800 focus:tw-border-blue-500 focus:tw-outline-none focus:tw-ring-2 focus:tw-ring-blue-200">
                <option value="">{agents.length ? 'Choisir…' : 'Aucun agent disponible'}</option>
                {agents.map(a => (
                  <option key={a.id} value={a.id}>{`${a.firstname ?? ''} ${a.lastname ?? ''}`.trim()}</option>
                ))}
              </select>
            </div>
          )}
          {type === 'CONGE' && soldeConges != null && (
            <Message severity="info" text={`Solde de congés restant : ${soldeConges} jour(s)`} className="w-full" />
          )}
          <div className="field">
            <label className="block text-sm font-medium mb-1">Date de début</label>
            <Calendar value={dateDebut} onChange={e => setDateDebut(e.value as Date)} dateFormat="dd/mm/yy" showIcon className="w-full"
              minDate={new Date()} selectOtherMonths />
          </div>
          <div className="field">
            <label className="block text-sm font-medium mb-1">Date de fin</label>
            <Calendar value={dateFin} onChange={e => setDateFin(e.value as Date)} dateFormat="dd/mm/yy" showIcon className="w-full"
              minDate={dateDebut ?? new Date()} maxDate={maxDateFin} selectOtherMonths
              disabled={type === 'CONGE' && (!dateDebut || soldeConges == null)} />
          </div>
          {nombreJoursDemandes > 0 && (
            <div className={depasseSolde ? 'text-red-600 text-sm' : 'text-color-secondary text-sm'}>
              {nombreJoursDemandes} jour(s) demandé(s)
              {depasseSolde && soldeConges != null && ` — dépasse votre solde restant (${soldeConges} j.)`}
            </div>
          )}
          {type === 'AUTORISATION' && (
            <div className="field">
              <label className="block text-sm font-medium mb-1">Motif</label>
              <Dropdown filter value={motif} onChange={e => setMotif(e.value)} options={motifsOptions}
                optionLabel="libelle" optionValue="libelle" placeholder="Sélectionner un motif" className="w-full" />
            </div>
          )}
          {error && <Message severity="error" text={error} className="w-full" />}
        </div>
      </Dialog>
    </div>
  )
}

function AValiderTab({ type, pourAgentsDuChef = false }: { type: TypeAbsence; pourAgentsDuChef?: boolean }) {
  const toast = useRef<Toast>(null)
  const { user } = useContext(UserContext)
  const {
    aValider, demandesDeMesAgents, loading, actionLoadingId, error,
    fetchAValider, fetchDemandesDeMesAgents, valider, rejeter, modifier, supprimer, definirSuppleant, clearError,
  } = useAbsenceStore()
  const [rejetDialogFor, setRejetDialogFor] = useState<DemandeAbsence | null>(null)
  const [motifRejet, setMotifRejet] = useState('')
  const [globalFilter, setGlobalFilter] = useState('')

  // Un chef de service ne désigne le suppléant de ses agents que depuis cette vue (ses propres
  // agents, déjà chargés dans `agents` via personnel/mes-agents) — jamais depuis "Qui est en
  // congé", vue globale réservée au CSA/Directeur.
  const [suppleantCible, setSuppleantCible] = useState<DemandeAbsence | null>(null)
  const [suppleantId, setSuppleantId] = useState('')

  // Un chef peut corriger ou supprimer une demande qu'il a lui-même saisie pour l'un de ses
  // agents (vue "Demandes de mes agents"), tant qu'aucune validation n'a encore eu lieu —
  // distinct de "Mes demandes", réservée à ce qui le concerne lui en tant que bénéficiaire.
  const [editing, setEditing] = useState<DemandeAbsence | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dateDebut, setDateDebut] = useState<Date | null>(null)
  const [dateFin, setDateFin] = useState<Date | null>(null)
  const [motif, setMotif] = useState('')
  const [soldeConges, setSoldeConges] = useState<number | null>(null)
  const [motifsOptions, setMotifsOptions] = useState<{ id: string; libelle: string }[]>([])
  const [agents, setAgents] = useState<Agent[]>([])
  const [beneficiaireId, setBeneficiaireId] = useState('')

  const demandes = pourAgentsDuChef ? demandesDeMesAgents : aValider

  useEffect(() => { pourAgentsDuChef ? fetchDemandesDeMesAgents(type) : fetchAValider(type) }, [type, pourAgentsDuChef])

  useEffect(() => {
    if (!pourAgentsDuChef) return
    if (type === 'AUTORISATION') {
      axiosInstance.get('demande-absence/motifs').then(({ data }) => setMotifsOptions(data)).catch(() => {})
    }
    axiosInstance.get('personnel/mes-agents').then(({ data }) => setAgents(data)).catch(() => setAgents([]))
  }, [type, pourAgentsDuChef])

  const peutModifier = (d: DemandeAbsence) =>
    pourAgentsDuChef && d.creePar === user?.login
    && !d.validationChef && !d.rejetChef && !d.validationCsa && !d.rejetCsa && !d.validationDirecteur

  const openEdit = (d: DemandeAbsence) => {
    setEditing(d)
    setDateDebut(new Date(d.dateDebut)); setDateFin(new Date(d.dateFin)); setMotif(d.motif ?? '')
    setBeneficiaireId(d.demandeurId)
    clearError()
    const agent = agents.find(a => a.id === d.demandeurId)
    setSoldeConges(agent?.soldeDisponible ?? agent?.soldeConges ?? null)
    setDialogOpen(true)
  }

  const confirmSupprimer = (d: DemandeAbsence) => {
    confirmDialog({
      message: 'Confirmez-vous la suppression de cette demande ?',
      header: 'Confirmation',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Supprimer',
      acceptClassName: 'p-button-danger',
      rejectLabel: 'Annuler',
      accept: async () => {
        try {
          await supprimer(d.id, type)
          toast.current?.show({ severity: 'success', summary: 'Office du Bac', detail: 'Demande supprimée', life: 4000 })
        } catch { /* error déjà affiché via le store */ }
      },
    })
  }

  const choisirBeneficiaire = (id: string) => {
    setBeneficiaireId(id); setDateDebut(null); setDateFin(null)
    const agent = agents.find(a => a.id === id)
    setSoldeConges(agent?.soldeDisponible ?? agent?.soldeConges ?? null)
  }

  const nombreJoursEdit = dateDebut && dateFin
    ? Math.round((Date.UTC(dateFin.getFullYear(), dateFin.getMonth(), dateFin.getDate())
        - Date.UTC(dateDebut.getFullYear(), dateDebut.getMonth(), dateDebut.getDate())) / 86400000) + 1
    : 0
  const depasseSoldeEdit = type === 'CONGE' && soldeConges != null && nombreJoursEdit > soldeConges
  const maxDateFinEdit = type === 'CONGE' && dateDebut && soldeConges != null
    ? new Date(dateDebut.getFullYear(), dateDebut.getMonth(), dateDebut.getDate() + (soldeConges - 1), 23, 59, 59, 999)
    : undefined
  const motifValideEdit = type === 'AUTORISATION' ? !!motif.trim() : true

  const submitEdit = async () => {
    if (!editing || !dateDebut || !dateFin || !motifValideEdit || !beneficiaireId || depasseSoldeEdit) return
    try {
      await modifier(editing.id, { type, dateDebut: toIso(dateDebut), dateFin: toIso(dateFin), motif: motif.trim(), beneficiaireId })
      toast.current?.show({ severity: 'success', summary: 'Office du Bac', detail: 'Demande modifiée avec succès', life: 4000 })
      setDialogOpen(false)
    } catch { /* error déjà affiché via le store */ }
  }

  const doValider = async (d: DemandeAbsence) => {
    try {
      await valider(d.id, type)
      toast.current?.show({ severity: 'success', summary: 'Office du Bac', detail: 'Demande validée', life: 4000 })
      refreshNotificationCounts()
    } catch { /* error déjà affiché via le store */ }
  }

  const confirmValider = (d: DemandeAbsence) => {
    confirmDialog({
      message: `Confirmez-vous la validation de la demande de ${d.demandeurNom} ?`,
      header: 'Confirmation',
      icon: 'pi pi-check-circle',
      acceptLabel: 'Valider',
      rejectLabel: 'Annuler',
      accept: () => doValider(d),
    })
  }

  const openRejet = (d: DemandeAbsence) => { setRejetDialogFor(d); setMotifRejet(''); clearError() }

  const doRejeter = async () => {
    if (!rejetDialogFor || !motifRejet.trim()) return
    try {
      await rejeter(rejetDialogFor.id, motifRejet.trim(), type)
      toast.current?.show({ severity: 'success', summary: 'Office du Bac', detail: 'Demande rejetée', life: 4000 })
      setRejetDialogFor(null)
      refreshNotificationCounts()
    } catch { /* error déjà affiché via le store */ }
  }

  const dateBody = (d: DemandeAbsence) => (
    <span>{new Date(d.dateDebut).toLocaleDateString('fr-FR')} → {new Date(d.dateFin).toLocaleDateString('fr-FR')}</span>
  )
  const statutBody = (d: DemandeAbsence) => <Tag severity={statutSeverity[d.statut]} value={fmtStatutAbsence(d.statut)} />

  const peutDefinirSuppleant = (d: DemandeAbsence) => pourAgentsDuChef && type === 'CONGE' && d.statut === 'VALIDEE'
  const ouvrirSuppleant = (d: DemandeAbsence) => { setSuppleantCible(d); setSuppleantId(d.suppleantId ?? ''); clearError() }
  const fermerSuppleant = () => setSuppleantCible(null)
  const enregistrerSuppleant = async () => {
    if (!suppleantCible) return
    try {
      await definirSuppleant(suppleantCible.id, suppleantId || null)
      toast.current?.show({ severity: 'success', summary: 'Office du Bac', detail: 'Suppléant mis à jour', life: 4000 })
      fermerSuppleant()
    } catch { /* error affiché dans le dialogue via le store */ }
  }

  // Le chef ne peut agir que sur les demandes encore à l'étape chef (vue "Demandes de mes
  // agents", qui montre tout l'historique) ; CSA/Directeur voient déjà une liste pré-filtrée
  // sur leur propre étape (aValider), donc toujours actionnable.
  const actionsBody = (d: DemandeAbsence) => {
    const actionnable = pourAgentsDuChef ? d.statut === 'EN_ATTENTE_CHEF' : true
    const modifiable = peutModifier(d)
    const suppleant = peutDefinirSuppleant(d)
    if (!actionnable && !modifiable && !suppleant) return null
    return (
      <div className="flex gap-2 justify-content-center flex-wrap">
        {actionnable && (
          <>
            <Button label="Valider" icon="pi pi-check" severity="success" size="small"
              loading={actionLoadingId === d.id} onClick={() => confirmValider(d)} />
            <Button label="Rejeter" icon="pi pi-times" severity="danger" size="small" outlined
              loading={actionLoadingId === d.id} onClick={() => openRejet(d)} />
          </>
        )}
        {modifiable && (
          <>
            <Button icon="pi pi-pencil" rounded outlined size="small" onClick={() => openEdit(d)} />
            <Button icon="pi pi-trash" rounded outlined severity="danger" size="small"
              loading={actionLoadingId === d.id} onClick={() => confirmSupprimer(d)} />
          </>
        )}
        {suppleant && (
          <Button icon="pi pi-user-edit" label={d.suppleantNom ? 'Changer suppléant' : 'Désigner suppléant'} size="small" outlined
            loading={actionLoadingId === d.id} onClick={() => ouvrirSuppleant(d)} />
        )}
      </div>
    )
  }

  return (
    <div>
      <Toast ref={toast} />
      <ConfirmDialog />
      <DataTable value={demandes} loading={loading} paginator rows={10} rowsPerPageOptions={[10, 25, 50]}
        emptyMessage={pourAgentsDuChef ? "Aucune demande de vos agents" : "Aucune demande en attente de votre validation"} responsiveLayout="scroll"
        globalFilter={globalFilter} globalFilterFields={['demandeurNom', 'motif', 'statut', 'motifRejetChef', 'motifRejetCsa', 'motifRejet']}
        header={
          <div className="flex justify-content-end">
            <span className="p-input-icon-left">
              <i className="pi pi-search" />
              <InputText value={globalFilter} onChange={e => setGlobalFilter(e.target.value)} placeholder="Rechercher…" />
            </span>
          </div>
        }>
        <Column header="Demandeur" field="demandeurNom" />
        <Column header="Période" body={dateBody} />
        {type === 'AUTORISATION' && <Column header="Motif" field="motif" />}
        <Column header="Étapes" body={etapesBody} />
        <Column header="Statut" body={statutBody} />
        {pourAgentsDuChef && type === 'CONGE' && (
          <Column header="Suppléant" body={(d: DemandeAbsence) => d.suppleantNom
            ? <Tag severity="info" icon="pi pi-user" value={d.suppleantNom} />
            : <span className="text-color-secondary">Aucun</span>} />
        )}
        <Column header="Actions" body={actionsBody} align="center" alignHeader="center" />
      </DataTable>

      <Dialog header={`Suppléant de ${suppleantCible?.demandeurNom ?? ''}`} visible={!!suppleantCible} onHide={fermerSuppleant}
        style={{ width: '28rem' }} draggable={false}
        footer={
          <div className="flex gap-2">
            <Button label="Annuler" outlined className="flex-1" onClick={fermerSuppleant} />
            <Button label="Enregistrer" className="flex-1"
              loading={actionLoadingId === suppleantCible?.id} onClick={enregistrerSuppleant} />
          </div>
        }>
        <div className="field">
          <label className="block text-sm font-medium mb-1">Agent suppléant (de votre division)</label>
          <Dropdown value={suppleantId} onChange={e => setSuppleantId(e.value)} className="w-full"
            showClear filter
            options={agents.filter(a => a.id !== suppleantCible?.demandeurId).map(a => ({
              label: `${a.firstname ?? ''} ${a.lastname ?? ''}`.trim(), value: a.id,
            }))}
            placeholder="Aucun suppléant" />
        </div>
        {error && <Message severity="error" text={error} className="w-full mt-3" />}
      </Dialog>

      <Dialog header="Motif du rejet" visible={!!rejetDialogFor} onHide={() => setRejetDialogFor(null)}
        style={{ width: '28rem' }} draggable={false}
        footer={
          <div className="flex gap-2">
            <Button label="Annuler" outlined className="flex-1" onClick={() => setRejetDialogFor(null)} />
            <Button label="Confirmer le rejet" severity="danger" className="flex-1"
              disabled={!motifRejet.trim()} onClick={doRejeter} />
          </div>
        }>
        <InputTextarea value={motifRejet} onChange={e => setMotifRejet(e.target.value)} rows={3} className="w-full" autoFocus />
        {error && <Message severity="error" text={error} className="w-full mt-2" />}
      </Dialog>

      {pourAgentsDuChef && (
        <Dialog header={type === 'CONGE' ? 'Modifier la demande de congés' : "Modifier la demande d'autorisation d'absence"}
          visible={dialogOpen} onHide={() => setDialogOpen(false)} style={{ width: '30rem' }} draggable={false}
          footer={
            <div className="flex gap-2">
              <Button label="Annuler" outlined className="flex-1" onClick={() => setDialogOpen(false)} />
              <Button label={loading ? 'Enregistrement…' : 'Enregistrer'} className="flex-1" loading={loading}
                disabled={!dateDebut || !dateFin || !motifValideEdit || !beneficiaireId || depasseSoldeEdit} onClick={submitEdit} />
            </div>
          }>
          <div className="flex flex-column gap-3">
            <div className="field">
              <label className="block text-sm font-medium mb-1">Pour qui ?</label>
              <select value={beneficiaireId} onChange={e => choisirBeneficiaire(e.target.value)}
                className="tw-w-full tw-rounded-lg tw-border tw-border-gray-300 tw-bg-white tw-px-3 tw-py-2 tw-text-sm tw-text-gray-800 focus:tw-border-blue-500 focus:tw-outline-none focus:tw-ring-2 focus:tw-ring-blue-200">
                <option value="">Choisir…</option>
                {agents.map(a => (
                  <option key={a.id} value={a.id}>{`${a.firstname ?? ''} ${a.lastname ?? ''}`.trim()}</option>
                ))}
              </select>
            </div>
            {type === 'CONGE' && soldeConges != null && (
              <Message severity="info" text={`Solde de congés restant : ${soldeConges} jour(s)`} className="w-full" />
            )}
            <div className="field">
              <label className="block text-sm font-medium mb-1">Date de début</label>
              <Calendar value={dateDebut} onChange={e => setDateDebut(e.value as Date)} dateFormat="dd/mm/yy" showIcon className="w-full"
                minDate={new Date()} selectOtherMonths />
            </div>
            <div className="field">
              <label className="block text-sm font-medium mb-1">Date de fin</label>
              <Calendar value={dateFin} onChange={e => setDateFin(e.value as Date)} dateFormat="dd/mm/yy" showIcon className="w-full"
                minDate={dateDebut ?? new Date()} maxDate={maxDateFinEdit} selectOtherMonths
                disabled={type === 'CONGE' && (!dateDebut || soldeConges == null)} />
            </div>
            {nombreJoursEdit > 0 && (
              <div className={depasseSoldeEdit ? 'text-red-600 text-sm' : 'text-color-secondary text-sm'}>
                {nombreJoursEdit} jour(s) demandé(s)
                {depasseSoldeEdit && soldeConges != null && ` — dépasse le solde restant (${soldeConges} j.)`}
              </div>
            )}
            {type === 'AUTORISATION' && (
              <div className="field">
                <label className="block text-sm font-medium mb-1">Motif</label>
                <Dropdown filter value={motif} onChange={e => setMotif(e.value)} options={motifsOptions}
                  optionLabel="libelle" optionValue="libelle" placeholder="Sélectionner un motif" className="w-full" />
              </div>
            )}
            {error && <Message severity="error" text={error} className="w-full" />}
          </div>
        </Dialog>
      )}
    </div>
  )
}

// Historique des demandes déjà traitées (VALIDEE ou REJETEE) — visible pour toute la chaîne
// (chef, CSA, directeur, admin), avec le détail de qui a validé/rejeté à chaque étape. Le
// téléchargement du PDF apparaît comme action dès qu'une AUTORISATION est validée, réservé à
// CSA/Directeur/Admin (le chef voit l'historique mais pas le bouton de téléchargement).
function DejaTraiteesTab({ type, peutTelecharger }: { type: TypeAbsence; peutTelecharger: boolean }) {
  const toast = useRef<Toast>(null)
  const { demandesTraitees, loading, fetchDemandesTraitees } = useAbsenceStore()
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [globalFilter, setGlobalFilter] = useState('')

  useEffect(() => { fetchDemandesTraitees(type) }, [type])

  const telecharger = async (d: DemandeAbsence) => {
    setDownloadingId(d.id)
    try {
      const { data } = await axiosInstance.get(`demande-absence/${d.id}/autorisation.pdf`, { responseType: 'blob' })
      saveAs(data, `autorisation_absence_${d.demandeurNom.replace(/\s+/g, '_')}.pdf`)
    } catch {
      toast.current?.show({ severity: 'error', summary: 'Office du Bac', detail: 'Téléchargement impossible', life: 4000 })
    } finally {
      setDownloadingId(null)
    }
  }

  const dateBody = (d: DemandeAbsence) => (
    <span>{new Date(d.dateDebut).toLocaleDateString('fr-FR')} → {new Date(d.dateFin).toLocaleDateString('fr-FR')}</span>
  )
  const statutBody = (d: DemandeAbsence) => <Tag severity={statutSeverity[d.statut]} value={fmtStatutAbsence(d.statut)} />
  const actionsBody = (d: DemandeAbsence) => (
    peutTelecharger && type === 'AUTORISATION' && d.statut === 'VALIDEE' && (
      <Button label="Télécharger" icon="pi pi-download" size="small"
        loading={downloadingId === d.id} onClick={() => telecharger(d)} />
    )
  )

  return (
    <div>
      <Toast ref={toast} />
      <DataTable value={demandesTraitees} loading={loading} paginator rows={10} rowsPerPageOptions={[10, 25, 50]}
        emptyMessage="Aucune demande déjà traitée" responsiveLayout="scroll"
        globalFilter={globalFilter} globalFilterFields={['demandeurNom', 'motif', 'statut', 'motifRejetChef', 'motifRejetCsa', 'motifRejet']}
        header={
          <div className="flex justify-content-end">
            <span className="p-input-icon-left">
              <i className="pi pi-search" />
              <InputText value={globalFilter} onChange={e => setGlobalFilter(e.target.value)} placeholder="Rechercher…" />
            </span>
          </div>
        }>
        <Column header="Demandeur" field="demandeurNom" />
        <Column header="Période" body={dateBody} />
        {type === 'AUTORISATION' && <Column header="Motif" field="motif" />}
        <Column header="Étapes" body={etapesBody} />
        <Column header="Statut" body={statutBody} />
        {peutTelecharger && <Column header="Actions" body={actionsBody} align="center" alignHeader="center" />}
      </DataTable>
    </div>
  )
}

interface Agent {
  id: string
  firstname?: string
  lastname?: string
  matricule?: string
  phone?: string
  fonction?: { libelle?: string } | null
  typePersonnel?: TypePersonnel | null
  soldeConges?: number | null
  soldeDisponible?: number | null
  joursAutorisationCumules?: number | null
}

// Vue ouverte à tout agent (pas seulement chef/CSA/Directeur) : qui est actuellement en congé
// validé (ou le sera prochainement), avec son suppléant éventuel — pour pouvoir renseigner un
// usager sans avoir à interroger le chef de service. Seuls le CSA/Directeur (comme l'Assistante
// Directeur/Admin), supervisant tout le personnel, désignent le suppléant depuis cette vue
// globale — un chef de service le fait depuis "Demandes de mes agents" (cf. AValiderTab), avec
// la liste déroulante limitée à ses seuls agents.
function CongesEnCoursTab() {
  const toast = useRef<Toast>(null)
  const { user } = useContext(UserContext)
  const peutGererSuppleant = aUnDesRoles(user, ['CSA', 'DIRECTEUR', 'ASSISTANTE_DIRECTEUR', 'ADMIN'])
  const { congesEnCours, loading, actionLoadingId, error, fetchCongesEnCours, definirSuppleant, clearError } = useAbsenceStore()
  const [tousAgents, setTousAgents] = useState<Agent[]>([])
  const [cible, setCible] = useState<DemandeAbsence | null>(null)
  const [suppleantId, setSuppleantId] = useState('')
  const [globalFilter, setGlobalFilter] = useState('')

  useEffect(() => { fetchCongesEnCours() }, [])
  useEffect(() => {
    if (!peutGererSuppleant) return
    axiosInstance.get('personnel/tous-agents').then(({ data }) => setTousAgents(data)).catch(() => setTousAgents([]))
  }, [peutGererSuppleant])

  const ouvrir = (d: DemandeAbsence) => { setCible(d); setSuppleantId(d.suppleantId ?? ''); clearError() }
  const fermer = () => setCible(null)

  const enregistrer = async () => {
    if (!cible) return
    try {
      await definirSuppleant(cible.id, suppleantId || null)
      toast.current?.show({ severity: 'success', summary: 'Office du Bac', detail: 'Suppléant mis à jour', life: 4000 })
      fermer()
    } catch { /* error affiché dans le dialogue via le store */ }
  }

  const dateBody = (d: DemandeAbsence) => (
    <span>{new Date(d.dateDebut).toLocaleDateString('fr-FR')} → {new Date(d.dateFin).toLocaleDateString('fr-FR')}</span>
  )
  // Un congé déjà validé mais pas encore commencé doit rester visible (l'agent va bientôt
  // partir) — ce badge distingue les deux cas pour que ce soit clair d'un coup d'œil.
  const estDeja = (d: DemandeAbsence) => new Date(d.dateDebut) <= new Date()
  const statutBody = (d: DemandeAbsence) => (
    estDeja(d)
      ? <Tag severity="success" value="En cours" />
      : <Tag severity="warning" value="À venir" />
  )
  const suppleantBody = (d: DemandeAbsence) => d.suppleantNom
    ? <Tag severity="info" icon="pi pi-user" value={d.suppleantNom} />
    : <span className="text-color-secondary">Aucun</span>
  const actionsBody = (d: DemandeAbsence) => (
    peutGererSuppleant && (
      <Button icon="pi pi-user-edit" label={d.suppleantNom ? 'Changer' : 'Désigner'} size="small" outlined
        loading={actionLoadingId === d.id} onClick={() => ouvrir(d)} />
    )
  )

  return (
    <div>
      <Toast ref={toast} />
      <p className="text-color-secondary mb-3">
        {congesEnCours.length} agent(s) en congé validé — en cours ou à venir
      </p>

      <DataTable value={congesEnCours} loading={loading} paginator rows={10} rowsPerPageOptions={[10, 25, 50]}
        emptyMessage="Aucun congé en cours ou à venir" responsiveLayout="scroll"
        globalFilter={globalFilter} globalFilterFields={['demandeurNom', 'suppleantNom']}
        header={
          <div className="flex justify-content-end">
            <span className="p-input-icon-left">
              <i className="pi pi-search" />
              <InputText value={globalFilter} onChange={e => setGlobalFilter(e.target.value)} placeholder="Rechercher…" />
            </span>
          </div>
        }>
        <Column header="Agent" field="demandeurNom" />
        <Column header="Période" body={dateBody} />
        <Column header="Jours" field="nombreJours" />
        <Column header="Statut" body={statutBody} align="center" alignHeader="center" />
        <Column header="Suppléant" body={suppleantBody} />
        {peutGererSuppleant && <Column header="Actions" body={actionsBody} align="center" alignHeader="center" />}
      </DataTable>

      <Dialog header={`Suppléant de ${cible?.demandeurNom ?? ''}`} visible={!!cible} onHide={fermer}
        style={{ width: '28rem' }} draggable={false}
        footer={
          <div className="flex gap-2">
            <Button label="Annuler" outlined className="flex-1" onClick={fermer} />
            <Button label="Enregistrer" className="flex-1"
              loading={actionLoadingId === cible?.id} onClick={enregistrer} />
          </div>
        }>
        <div className="field">
          <label className="block text-sm font-medium mb-1">Agent suppléant</label>
          <Dropdown value={suppleantId} onChange={e => setSuppleantId(e.value)} className="w-full"
            showClear filter
            options={tousAgents.filter(a => a.id !== cible?.demandeurId).map(a => ({
              label: `${a.firstname ?? ''} ${a.lastname ?? ''}`.trim(), value: a.id,
            }))}
            placeholder="Aucun suppléant" />
        </div>
        {error && <Message severity="error" text={error} className="w-full mt-3" />}
      </Dialog>
    </div>
  )
}

// Vue globale (tous les agents, tous les statuts confondus), ouverte à l'Admin et au Directeur —
// ce dernier n'y vient que pour annuler une demande validée, seul le Admin peut corriger
// (dates/motif, bénéficiaire et type inchangés) une demande pas encore traitée. Une demande déjà
// VALIDEE ne se corrige plus du tout ici : seul le Directeur peut l'annuler, ce qui rétablit le
// solde normal — sans annulation préalable, aucune modification n'est possible dessus (cf.
// DemandeAbsenceService.modifier/annuler côté backend).
function ToutesTab({ type, peutCorriger }: { type: TypeAbsence; peutCorriger: boolean }) {
  const toast = useRef<Toast>(null)
  const { user } = useContext(UserContext)
  const estDirecteur = aUnDesRoles(user, ['DIRECTEUR'])
  const { toutes, loading, actionLoadingId, error, fetchToutes, modifier, annuler, clearError } = useAbsenceStore()
  const [globalFilter, setGlobalFilter] = useState('')
  const [editing, setEditing] = useState<DemandeAbsence | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dateDebut, setDateDebut] = useState<Date | null>(null)
  const [dateFin, setDateFin] = useState<Date | null>(null)
  const [motif, setMotif] = useState('')
  const [motifsOptions, setMotifsOptions] = useState<{ id: string; libelle: string }[]>([])
  const [saving, setSaving] = useState(false)
  const [tousAgents, setTousAgents] = useState<Agent[]>([])
  // Même plafond qu'à la création, sans exception : le solde disponible actuel de l'agent, point
  // final — y compris pour corriger une demande déjà validée (cf. DemandeAbsenceService.modifier).
  const [soldeConges, setSoldeConges] = useState<number | null>(null)

  useEffect(() => { fetchToutes(type) }, [type])
  useEffect(() => {
    axiosInstance.get('demande-absence/motifs').then(({ data }) => setMotifsOptions(data)).catch(() => {})
    axiosInstance.get('personnel/tous-agents').then(({ data }) => setTousAgents(data)).catch(() => setTousAgents([]))
  }, [])

  const openEdit = async (d: DemandeAbsence) => {
    setEditing(d)
    setDateDebut(new Date(d.dateDebut)); setDateFin(new Date(d.dateFin)); setMotif(d.motif ?? '')
    clearError()
    if (d.type === 'CONGE') {
      // La liste peut ne pas encore être chargée si on ouvre « Corriger » juste après avoir
      // changé d'onglet (effet encore en vol) — on la recharge alors à la demande pour ne jamais
      // laisser le plafond/grisage silencieusement désactivé faute de données.
      let liste = tousAgents
      if (liste.length === 0) {
        try {
          const { data } = await axiosInstance.get('personnel/tous-agents')
          liste = data
          setTousAgents(data)
        } catch { liste = [] }
      }
      const agent = liste.find(a => a.id === d.demandeurId)
      setSoldeConges(agent?.soldeDisponible ?? agent?.soldeConges ?? null)
    } else {
      setSoldeConges(null)
    }
    setDialogOpen(true)
  }

  const motifValideEdit = editing?.type === 'AUTORISATION' ? !!motif.trim() : true
  const nombreJoursEdit = dateDebut && dateFin
    ? Math.round((Date.UTC(dateFin.getFullYear(), dateFin.getMonth(), dateFin.getDate())
        - Date.UTC(dateDebut.getFullYear(), dateDebut.getMonth(), dateDebut.getDate())) / 86400000) + 1
    : 0
  const depasseSoldeEdit = editing?.type === 'CONGE' && soldeConges != null && nombreJoursEdit > soldeConges
  // Les jours au-delà du plafond apparaissent grisés dans le calendrier, comme pour une nouvelle
  // demande (cf. MesDemandesTab) — la saisie elle-même empêche déjà de dépasser le solde.
  const maxDateFinEdit = editing?.type === 'CONGE' && dateDebut && soldeConges != null
    ? new Date(dateDebut.getFullYear(), dateDebut.getMonth(), dateDebut.getDate() + (soldeConges - 1), 23, 59, 59, 999)
    : undefined

  const submitEdit = async () => {
    if (!editing || !dateDebut || !dateFin || !motifValideEdit || depasseSoldeEdit) return
    setSaving(true)
    try {
      await modifier(editing.id, { type: editing.type, dateDebut: toIso(dateDebut), dateFin: toIso(dateFin), motif: motif.trim() })
      toast.current?.show({ severity: 'success', summary: 'Office du Bac', detail: 'Demande corrigée avec succès', life: 4000 })
      setDialogOpen(false)
    } catch { /* error déjà affiché via le store */ }
    finally { setSaving(false) }
  }

  const doAnnuler = async (d: DemandeAbsence) => {
    try {
      await annuler(d.id, type)
      toast.current?.show({ severity: 'success', summary: 'Office du Bac', detail: 'Demande annulée, solde rétabli', life: 4000 })
    } catch { /* error déjà affiché via le store */ }
  }
  const confirmAnnuler = (d: DemandeAbsence) => {
    confirmDialog({
      message: `Annuler la demande validée de ${d.demandeurNom} ? Ses ${d.nombreJours} jour(s) seront rétablis dans son solde.`,
      header: 'Confirmation',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Annuler la demande',
      acceptClassName: 'p-button-danger',
      rejectLabel: 'Retour',
      accept: () => doAnnuler(d),
    })
  }

  const dateBody = (d: DemandeAbsence) => (
    <span>{new Date(d.dateDebut).toLocaleDateString('fr-FR')} → {new Date(d.dateFin).toLocaleDateString('fr-FR')}</span>
  )
  const statutBody = (d: DemandeAbsence) => <Tag severity={statutSeverity[d.statut]} value={fmtStatutAbsence(d.statut)} />
  const typeBody = (d: DemandeAbsence) => <Tag severity={d.type === 'CONGE' ? 'info' : 'warning'} value={d.type === 'CONGE' ? 'Congé' : 'Autorisation'} />
  // Même règle que partout ailleurs dans l'application (Mes demandes, À valider…) : dès qu'un
  // validateur s'est prononcé, plus aucune correction n'est possible — seule une demande encore
  // EN_ATTENTE_* se corrige directement ; une VALIDEE passe par l'annulation du Directeur ; une
  // REJETEE ou ANNULEE est définitivement close, il faut en soumettre une nouvelle.
  const actionsBody = (d: DemandeAbsence) => {
    if (d.statut === 'VALIDEE') {
      if (!estDirecteur) return null
      return (
        <Button icon="pi pi-ban" label="Annuler" size="small" outlined severity="danger"
          loading={actionLoadingId === d.id} onClick={() => confirmAnnuler(d)} />
      )
    }
    if (d.statut === 'REJETEE' || d.statut === 'ANNULEE') return null
    if (!peutCorriger) return null
    return <Button icon="pi pi-pencil" label="Corriger" size="small" outlined onClick={() => openEdit(d)} />
  }

  return (
    <div>
      <Toast ref={toast} />
      <ConfirmDialog />
      <p className="text-color-secondary mb-3">
        Vue globale, tous agents et tous statuts confondus — une demande non encore validée se corrige directement ;
        une demande déjà validée doit d&apos;abord être annulée par le Directeur (solde rétabli) avant toute correction.
      </p>
      <DataTable value={toutes} loading={loading} paginator rows={10} rowsPerPageOptions={[10, 25, 50]}
        emptyMessage="Aucune demande" responsiveLayout="scroll"
        globalFilter={globalFilter} globalFilterFields={['demandeurNom', 'motif', 'statut', 'motifRejetChef', 'motifRejetCsa', 'motifRejet']}
        header={
          <div className="flex justify-content-end">
            <span className="p-input-icon-left">
              <i className="pi pi-search" />
              <InputText value={globalFilter} onChange={e => setGlobalFilter(e.target.value)} placeholder="Rechercher…" />
            </span>
          </div>
        }>
        <Column header="Agent" field="demandeurNom" />
        <Column header="Type" body={typeBody} />
        <Column header="Période" body={dateBody} />
        <Column header="Jours" field="nombreJours" />
        {type === 'AUTORISATION' && <Column header="Motif" field="motif" />}
        <Column header="Étapes" body={etapesBody} />
        <Column header="Statut" body={statutBody} />
        <Column header="Actions" body={actionsBody} align="center" alignHeader="center" />
      </DataTable>

      <Dialog header={`Corriger la demande de ${editing?.demandeurNom ?? ''}`} visible={dialogOpen} onHide={() => setDialogOpen(false)}
        style={{ width: '30rem' }} draggable={false}
        footer={
          <div className="flex gap-2">
            <Button label="Annuler" outlined className="flex-1" onClick={() => setDialogOpen(false)} />
            <Button label={saving ? 'Enregistrement…' : 'Enregistrer'} className="flex-1" loading={saving}
              disabled={!dateDebut || !dateFin || !motifValideEdit || depasseSoldeEdit} onClick={submitEdit} />
          </div>
        }>
        <div className="flex flex-column gap-3">
          {editing?.type === 'CONGE' && soldeConges != null && (
            <Message severity="info" text={`Solde de congés disponible pour cette correction : ${soldeConges} jour(s)`} className="w-full" />
          )}
          <div className="field">
            <label className="block text-sm font-medium mb-1">Date de début</label>
            <Calendar value={dateDebut} onChange={e => setDateDebut(e.value as Date)} dateFormat="dd/mm/yy" showIcon className="w-full" selectOtherMonths />
          </div>
          <div className="field">
            <label className="block text-sm font-medium mb-1">Date de fin</label>
            <Calendar value={dateFin} onChange={e => setDateFin(e.value as Date)} dateFormat="dd/mm/yy" showIcon className="w-full"
              minDate={dateDebut ?? undefined} maxDate={maxDateFinEdit} selectOtherMonths />
          </div>
          {nombreJoursEdit > 0 && (
            <div className={depasseSoldeEdit ? 'text-red-600 text-sm' : 'text-color-secondary text-sm'}>
              {nombreJoursEdit} jour(s)
              {depasseSoldeEdit && soldeConges != null && ` — dépasse le solde disponible (${soldeConges} j.)`}
            </div>
          )}
          {editing?.type === 'AUTORISATION' && (
            <div className="field">
              <label className="block text-sm font-medium mb-1">Motif</label>
              <Dropdown filter value={motif} onChange={e => setMotif(e.value)} options={motifsOptions}
                optionLabel="libelle" optionValue="libelle" placeholder="Sélectionner un motif" className="w-full" />
            </div>
          )}
          {error && <Message severity="error" text={error} className="w-full" />}
        </div>
      </Dialog>
    </div>
  )
}

function MesAgentsTab() {
  const [agents, setAgents] = useState<Agent[]>([])
  const [loading, setLoading] = useState(false)
  const [globalFilter, setGlobalFilter] = useState('')

  useEffect(() => {
    setLoading(true)
    axiosInstance.get('personnel/mes-agents')
      .then(({ data }) => setAgents(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const nomBody = (a: Agent) => `${a.firstname ?? ''} ${a.lastname ?? ''}`.trim() || '—'
  const fonctionBody = (a: Agent) => a.fonction?.libelle || '—'
  const soldeBody = (a: Agent) => {
    const solde = a.soldeDisponible ?? a.soldeConges
    return solde != null ? `${solde} jour(s)` : '—'
  }

  return (
    <DataTable value={agents} loading={loading} paginator rows={10} rowsPerPageOptions={[10, 25, 50]}
      emptyMessage="Aucun agent dans votre division" responsiveLayout="scroll"
      globalFilter={globalFilter} globalFilterFields={['firstname', 'lastname', 'matricule', 'phone', 'fonction.libelle']}
      header={
        <div className="flex justify-content-end">
          <span className="p-input-icon-left">
            <i className="pi pi-search" />
            <InputText value={globalFilter} onChange={e => setGlobalFilter(e.target.value)} placeholder="Rechercher…" />
          </span>
        </div>
      }>
      <Column header="Nom" body={nomBody} />
      <Column header="Matricule" field="matricule" body={(a: Agent) => a.matricule || '—'} />
      <Column header="Fonction" body={fonctionBody} />
      <Column header="Type de personnel" body={(a: Agent) => a.typePersonnel ? fmtTypePersonnel(a.typePersonnel) : '—'} />
      <Column header="Solde de congés" body={soldeBody} />
      <Column header="Jours pris depuis le dernier congé" field="joursAutorisationCumules"
        body={(a: Agent) => a.joursAutorisationCumules ?? 0} />
      <Column header="Téléphone" field="phone" body={(a: Agent) => a.phone || '—'} />
    </DataTable>
  )
}

// Seuls ces profils peuvent être amenés à valider une demande (CSA/DIRECTEUR/ADMIN au niveau
// central, CHEF_SERVICE s'il est effectivement chef d'une division) — les autres (Agent, etc.)
// ne valident jamais rien et n'ont donc pas d'onglet "À valider".
const ROLES_VALIDATEURS = ['CSA', 'DIRECTEUR', 'ASSISTANTE_DIRECTEUR', 'ADMIN', 'CHEF_SERVICE']
// Seuls ces rôles peuvent télécharger le PDF d'une autorisation d'absence validée
const ROLES_TELECHARGEMENT = ['CSA', 'DIRECTEUR', 'ASSISTANTE_DIRECTEUR', 'ADMIN']

function AbsenceModuleContent({ type, titre, description }: { type: TypeAbsence; titre: string; description: string }) {
  const { user } = useContext(UserContext)
  const notificationCounts = useNotificationCounts(!!user)
  const compteAValider = type === 'CONGE' ? notificationCounts.conges : notificationCounts.absences

  // Le statut de chef vient de la division (qui en a été désigné chef dans l'écran Divisions),
  // jamais du rôle/droit supplémentaire CHEF_SERVICE : un compte peut être chef d'une division
  // sans que ce droit lui ait été accordé séparément — sinon il ne verrait aucun onglet de
  // validation pour les demandes de ses agents.
  const [estChefDivision, setEstChefDivision] = useState(false)
  useEffect(() => {
    axiosInstance.get('personnel/suis-chef-de-division')
      .then(({ data }) => setEstChefDivision(!!data))
      .catch(() => setEstChefDivision(false))
  }, [])

  // Un CSA/Directeur/Assistante Directeur/Admin voit la file globale "À valider" même s'il est
  // par ailleurs désigné chef d'une division (ex: le Directeur chef de la division "Direction")
  // — sinon son onglet de validation se limite à tort aux seuls agents de cette division.
  const estSuperviseurGlobal = aUnDesRoles(user, ['CSA', 'DIRECTEUR', 'ASSISTANTE_DIRECTEUR', 'ADMIN'])
  const estChefService = estChefDivision && !estSuperviseurGlobal
  const peutValider = aUnDesRoles(user, ROLES_VALIDATEURS) || estChefDivision
  const peutTelecharger = aUnDesRoles(user, ROLES_TELECHARGEMENT)
  const estAdmin = aUnDesRoles(user, ['ADMIN'])
  // Le Directeur doit voir cet onglet même sans le rôle Admin : c'est le seul endroit où se
  // trouve le bouton « Annuler » d'une demande validée, qui lui est réservé.
  const peutVoirToutes = estAdmin || aUnDesRoles(user, ['DIRECTEUR'])

  return (
    <div className="card">
      <div className="mb-4">
        <h3 className="m-0">{titre}</h3>
        <p className="text-color-secondary mt-1 mb-0">{description}</p>
      </div>
      <TabView>
        {type === 'CONGE' && (
          <TabPanel header="Qui est en congé" leftIcon="pi pi-users mr-2">
            <CongesEnCoursTab />
          </TabPanel>
        )}
        <TabPanel header="Mes demandes" leftIcon="pi pi-calendar-times mr-2">
          <MesDemandesTab type={type} />
        </TabPanel>
        {peutValider && (
          <TabPanel
            header={
              <span className="flex align-items-center">
                {estChefService ? 'Demandes de mes agents' : 'À valider'} <OngletBadge count={compteAValider} />
              </span>
            }
            leftIcon="pi pi-check-square mr-2">
            <AValiderTab type={type} pourAgentsDuChef={estChefService} />
          </TabPanel>
        )}
        {peutValider && (
          <TabPanel header="Déjà validées" leftIcon="pi pi-history mr-2">
            <DejaTraiteesTab type={type} peutTelecharger={peutTelecharger} />
          </TabPanel>
        )}
        {estChefService && (
          <TabPanel header="Mes agents" leftIcon="pi pi-users mr-2">
            <MesAgentsTab />
          </TabPanel>
        )}
        {peutVoirToutes && (
          <TabPanel header="Toutes les demandes" leftIcon="pi pi-globe mr-2">
            <ToutesTab type={type} peutCorriger={estAdmin} />
          </TabPanel>
        )}
      </TabView>
    </div>
  )
}

export default function AbsenceModulePage({ type, titre, description }: { type: TypeAbsence; titre: string; description: string }) {
  return (
    <ProtectedRoute allowedRoles={TOUS_ROLES}>
      <AbsenceModuleContent type={type} titre={titre} description={description} />
    </ProtectedRoute>
  )
}
