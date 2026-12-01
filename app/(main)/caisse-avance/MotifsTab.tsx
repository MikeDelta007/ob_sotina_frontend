'use client'
import { useState } from 'react'
import { Button } from 'primereact/button'
import { Checkbox } from 'primereact/checkbox'
import { InputSwitch } from 'primereact/inputswitch'
import { Column } from 'primereact/column'
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog'
import { DataTable } from 'primereact/datatable'
import { Dialog } from 'primereact/dialog'
import { InputText } from 'primereact/inputtext'
import { Message } from 'primereact/message'
import { Tag } from 'primereact/tag'
import { useCaisseStore } from './useCaisseStore'
import type { Motif } from './types'
import { PageShell, StatusBadge, TableToolbar } from '../components/ui/PageShell'
import BasculeConfirmee from '../components/ui/BasculeConfirmee'

interface Props {
  lectureSeule?: boolean
  /** Page autonome (menu Motifs) : bandeau PageShell avec le bouton "Nouveau motif". */
  pleinePage?: boolean
}

export default function MotifsTab({ lectureSeule = false, pleinePage = false }: Props) {
  const { allMotifs, motifLoading, createMotif, updateMotif, deleteMotif } = useCaisseStore()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Motif | null>(null)
  const [libelle, setLibelle] = useState('')
  const [actif, setActif]     = useState(true)
  const [requiertSatisfaction, setRequiertSatisfaction] = useState(false)
  const [paiementChequeObligatoire, setPaiementChequeObligatoire] = useState(false)
  const [err, setErr]         = useState('')
  const [globalFilter, setGlobalFilter] = useState('')

  const openCreate = () => {
    setEditing(null); setLibelle(''); setActif(true)
    setRequiertSatisfaction(false); setPaiementChequeObligatoire(false)
    setErr(''); setDialogOpen(true)
  }
  const openEdit = (m: Motif) => {
    setEditing(m); setLibelle(m.libelle); setActif(m.actif)
    setRequiertSatisfaction(m.requiertSatisfaction); setPaiementChequeObligatoire(m.paiementChequeObligatoire)
    setErr(''); setDialogOpen(true)
  }

  const save = async () => {
    if (!libelle.trim()) { setErr('Libellé requis'); return }
    try {
      if (editing) await updateMotif(editing.id, { libelle: libelle.trim(), actif, requiertSatisfaction, paiementChequeObligatoire })
      else await createMotif(libelle.trim(), requiertSatisfaction, paiementChequeObligatoire)
      setDialogOpen(false)
    } catch {
      setErr('Erreur lors de l\'enregistrement')
    }
  }

  const confirmDelete = (m: Motif) => {
    confirmDialog({
      message: `Désactiver le motif "${m.libelle}" ? Il n'apparaîtra plus dans les choix disponibles.`,
      header: 'Confirmation',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Désactiver',
      rejectLabel: 'Annuler',
      accept: () => deleteMotif(m.id),
    })
  }

  // En lecture seule : simple pastille ; sinon interrupteur avec confirmation.
  const actifBody = (m: Motif) => lectureSeule
    ? <StatusBadge tone={m.actif ? 'ok' : 'neutral'} icon={m.actif ? 'pi-check-circle' : 'pi-minus-circle'}>{m.actif ? 'Actif' : 'Inactif'}</StatusBadge>
    : <BasculeConfirmee value={m.actif} libelle={`le motif « ${m.libelle} »`}
        onChange={actif => updateMotif(m.id, { libelle: m.libelle, actif, requiertSatisfaction: m.requiertSatisfaction, paiementChequeObligatoire: m.paiementChequeObligatoire })} />

  const satisfactionBody = (m: Motif) => lectureSeule
    ? (m.requiertSatisfaction
      ? <StatusBadge tone="warn" icon="pi-check-circle">Oui</StatusBadge>
      : <span className="text-color-secondary">—</span>)
    : <BasculeConfirmee value={m.requiertSatisfaction} ouiLabel="Oui" nonLabel="Non" width={80}
        verbeOui="Exiger la confirmation de satisfaction pour" verbeNon="Ne plus exiger la confirmation de satisfaction pour"
        libelle={`le motif « ${m.libelle} »`}
        onChange={requiertSatisfaction => updateMotif(m.id, { libelle: m.libelle, actif: m.actif, requiertSatisfaction, paiementChequeObligatoire: m.paiementChequeObligatoire })} />

  const chequeBody = (m: Motif) => lectureSeule
    ? (m.paiementChequeObligatoire
      ? <StatusBadge tone="info" icon="pi-money-bill">Oui</StatusBadge>
      : <span className="text-color-secondary">—</span>)
    : <BasculeConfirmee value={m.paiementChequeObligatoire} ouiLabel="Oui" nonLabel="Non" width={80}
        verbeOui="Rendre le paiement par chèque obligatoire pour" verbeNon="Ne plus imposer le paiement par chèque pour"
        libelle={`le motif « ${m.libelle} »`}
        onChange={paiementChequeObligatoire => updateMotif(m.id, { libelle: m.libelle, actif: m.actif, requiertSatisfaction: m.requiertSatisfaction, paiementChequeObligatoire })} />

  const actionsBody = (m: Motif) => (
    <div className="flex gap-2 justify-content-center">
      <Button icon="pi pi-pencil" text size="small" tooltip="Modifier" tooltipOptions={{ position: 'top' }} onClick={() => openEdit(m)} />
      {m.actif && (
        <Button icon="pi pi-trash" text severity="danger" size="small" tooltip="Supprimer" tooltipOptions={{ position: 'top' }} onClick={() => confirmDelete(m)} />
      )}
    </div>
  )

  const boutonNouveau = !lectureSeule
    ? <Button label="Nouveau motif" icon="pi pi-plus" className={pleinePage ? 'etp-hero-primary' : undefined} onClick={openCreate} />
    : undefined

  const contenu = (
    <>
      <ConfirmDialog />

      <div className="etp-card">
        <DataTable className="etp-list" value={allMotifs} paginator rows={10} rowsPerPageOptions={[10, 25, 50]}
          emptyMessage="Aucun motif enregistré" responsiveLayout="scroll"
          globalFilter={globalFilter} globalFilterFields={['libelle']}
          header={
            <TableToolbar icon="pi-list" title="Liste des motifs" subtitle="Motifs proposés à la création d'une demande"
              search={globalFilter} onSearch={setGlobalFilter}>
              {!pleinePage && boutonNouveau}
            </TableToolbar>
          }>
          <Column header="Libellé" field="libelle" />
          <Column header="Statut" body={actifBody} align="center" alignHeader="center" />
          <Column header="Satisfaction requise" body={satisfactionBody} align="center" alignHeader="center" />
          <Column header="Chèque obligatoire" body={chequeBody} align="center" alignHeader="center" />
          {!lectureSeule && <Column header="Actions" body={actionsBody} align="center" alignHeader="center" />}
        </DataTable>
      </div>

      <Dialog header={editing ? 'Modifier le motif' : 'Nouveau motif'} visible={dialogOpen}
        onHide={() => setDialogOpen(false)} style={{ width: '25rem' }} draggable={false}
        footer={
          <div className="flex gap-2">
            <Button label="Annuler" outlined className="flex-1" onClick={() => setDialogOpen(false)} />
            <Button label={motifLoading ? 'Enregistrement…' : 'Enregistrer'} className="flex-1"
              loading={motifLoading} disabled={!libelle.trim()} onClick={save} />
          </div>
        }>
        <div className="flex flex-column gap-3">
          <div className="field">
            <label className="block text-sm font-medium mb-1">Libellé</label>
            <InputText value={libelle} onChange={e => setLibelle(e.target.value)} className="w-full" autoFocus />
          </div>
          <div className="flex align-items-center gap-2">
            <Checkbox inputId="requiertSatisfaction" checked={requiertSatisfaction}
              onChange={e => setRequiertSatisfaction(!!e.checked)} />
            <label htmlFor="requiertSatisfaction" className="text-sm">
              Exige la confirmation de satisfaction du demandeur avant décaissement
            </label>
          </div>
          <div className="flex align-items-center gap-2">
            <Checkbox inputId="paiementChequeObligatoire" checked={paiementChequeObligatoire}
              onChange={e => setPaiementChequeObligatoire(!!e.checked)} />
            <label htmlFor="paiementChequeObligatoire" className="text-sm">
              Paiement obligatoirement par chèque (même sous le seuil de 100 000 FCFA)
            </label>
          </div>
          {editing && (
            <div className="flex align-items-center gap-2">
              <InputSwitch inputId="actifMotifEb" checked={actif} onChange={e => setActif(!!e.value)} />
              <label htmlFor="actifMotifEb" className="text-sm">Actif</label>
            </div>
          )}
          {err && <Message severity="error" text={err} className="w-full" />}
        </div>
      </Dialog>
    </>
  )

  return pleinePage ? (
    <PageShell icon="pi-list" title="Motifs — Expression de besoin"
      subtitle={<>Motifs proposés à la création d&apos;une expression de besoin et d&apos;un mandatement</>}
      actions={boutonNouveau}>
      {contenu}
    </PageShell>
  ) : <div>{contenu}</div>
}
