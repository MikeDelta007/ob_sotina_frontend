'use client'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Button, type ButtonProps } from 'primereact/button'
import { Column } from 'primereact/column'
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog'
import { DataTable } from 'primereact/datatable'
import { Dialog } from 'primereact/dialog'
import { Dropdown } from 'primereact/dropdown'
import { InputSwitch } from 'primereact/inputswitch'
import { InputText } from 'primereact/inputtext'
import { Message } from 'primereact/message'
import { MultiSelect } from 'primereact/multiselect'
import { PageShell, StatusBadge, TableToolbar, type StatusTone } from '../components/ui/PageShell'
import ListeCompacte from '../components/ui/ListeCompacte'
import BasculeConfirmee from '../components/ui/BasculeConfirmee'

// Petits composants communs des modules Ticket restaurant et Ticket carburant, construits sur
// PrimeReact et les composants communs (PageShell, TableToolbar, StatusBadge) : mêmes listes,
// mêmes boutons et mêmes fenêtres que le reste de l'application.

type Variante = 'primaire' | 'succes' | 'danger' | 'contour' | 'dangerContour' | 'texte'

const VARIANTES: Record<Variante, Pick<ButtonProps, 'severity' | 'outlined' | 'text'>> = {
  primaire: {},
  succes: { severity: 'success' },
  danger: { severity: 'danger' },
  contour: { severity: 'secondary', outlined: true },
  dangerContour: { severity: 'danger', outlined: true },
  texte: { text: true },
}

export function Bouton({ children, variante = 'primaire', chargement, disabled, className, icone, onClick, title }: {
  children?: ReactNode
  variante?: Variante
  chargement?: boolean
  disabled?: boolean
  className?: string
  /** Icône PrimeIcons, ex. "pi pi-plus". */
  icone?: string
  onClick?: () => void
  title?: string
}) {
  return (
    <Button type="button" {...VARIANTES[variante]} icon={icone} loading={chargement} disabled={disabled || chargement}
      className={className} onClick={onClick} tooltip={title} tooltipOptions={{ position: 'top' }}>
      {children}
    </Button>
  )
}

// Pastilles de statut : StatusBadge commun.
const TONS: Record<'attente' | 'succes' | 'danger' | 'info', { tone: StatusTone; icon: string }> = {
  attente: { tone: 'warn', icon: 'pi-clock' },
  succes: { tone: 'ok', icon: 'pi-check-circle' },
  danger: { tone: 'ko', icon: 'pi-times-circle' },
  info: { tone: 'info', icon: 'pi-info-circle' },
}
export function Badge({ children, couleur }: { children: ReactNode; couleur: keyof typeof TONS }) {
  return <StatusBadge tone={TONS[couleur].tone} icon={TONS[couleur].icon}>{children}</StatusBadge>
}

export function Alerte({ children, type = 'erreur' }: { children: ReactNode; type?: 'erreur' | 'info' }) {
  return <Message severity={type === 'erreur' ? 'error' : 'info'} className="w-full justify-content-start" content={<span>{children}</span>} />
}

export function Champ({ etiquette, children }: { etiquette: string; children: ReactNode }) {
  return (
    <div className="field mb-0 flex flex-column gap-1">
      <label>{etiquette}</label>
      {children}
    </div>
  )
}

// Fenêtre de formulaire : Dialog PrimeReact (thème commun : en-tête, pied, largeur minimale).
export function Modal({ ouvert, titre, onFermer, children, pied, largeur = '44rem' }:
  { ouvert: boolean; titre: string; onFermer: () => void; children: ReactNode; pied?: ReactNode; largeur?: string }) {
  return (
    <Dialog header={titre} visible={ouvert} onHide={onFermer} style={{ width: largeur }} draggable={false}
      footer={pied ? <div className="flex gap-2">{pied}</div> : undefined}>
      {children}
    </Dialog>
  )
}

export interface Colonne<T> {
  titre: string
  rendu: (ligne: T) => ReactNode
  alignement?: 'gauche' | 'centre' | 'droite'
}

// Liste avec recherche (sur le texte de `recherche(ligne)`) et pagination : DataTable commun,
// barre d'outils TableToolbar (titre facultatif, actions dans `entete`).
export function Tableau<T>({ lignes, colonnes, recherche, vide, chargement, entete, titre, sousTitre, icone = 'pi-list', parPage = 10 }: {
  lignes: T[]
  colonnes: Colonne<T>[]
  recherche: (l: T) => string
  vide: string
  chargement?: boolean
  entete?: ReactNode
  titre?: ReactNode
  sousTitre?: ReactNode
  icone?: string
  parPage?: number
}) {
  const [filtre, setFiltre] = useState('')

  const filtrees = useMemo(() => {
    const f = filtre.trim().toLowerCase()
    return f ? lignes.filter(l => recherche(l).toLowerCase().includes(f)) : lignes
  }, [lignes, filtre, recherche])

  const align = (a?: Colonne<T>['alignement']) => (a === 'centre' ? 'center' : a === 'droite' ? 'right' : undefined)

  return (
    <div className="etp-card">
      <DataTable className="etp-list" value={filtrees} loading={chargement} paginator rows={parPage} rowsPerPageOptions={[10, 25, 50]}
        emptyMessage={vide} responsiveLayout="scroll"
        header={
          <TableToolbar icon={icone} title={titre} subtitle={sousTitre} search={filtre} onSearch={setFiltre}>
            {entete}
          </TableToolbar>
        }>
        {colonnes.map(c => (
          <Column key={c.titre} header={c.titre} body={(l: T) => c.rendu(l)} align={align(c.alignement)} alignHeader={align(c.alignement)} />
        ))}
      </DataTable>
    </div>
  )
}

// Sélecteur unique avec recherche (listes longues, ex. 400+ villes) : Dropdown PrimeReact filtrable.
// `optionsDesactivees` : valeurs visibles mais non sélectionnables (ex. ville déjà choisie).
export function SelectionUnique({ options, valeur, onChange, placeholder, optionsDesactivees }: {
  options: { label: string; value: string }[]
  valeur: string
  onChange: (v: string) => void
  placeholder: string
  optionsDesactivees?: string[]
}) {
  const opts = options.map(o => ({ ...o, label: o.label || '—', disabled: optionsDesactivees?.includes(o.value) }))
  return (
    <Dropdown value={valeur || null} onChange={e => onChange(e.value ?? '')} options={opts} optionDisabled="disabled"
      filter filterPlaceholder="Rechercher…" emptyFilterMessage="Aucun résultat" placeholder={placeholder} className="w-full" />
  )
}

// Sélecteur multiple avec recherche : MultiSelect PrimeReact (pastilles des éléments choisis).
export function SelectionMultiple({ options, valeur, onChange, placeholder }:
  { options: { label: string; value: string }[]; valeur: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  return (
    <MultiSelect value={valeur} onChange={e => onChange(e.value)} options={options.map(o => ({ ...o, label: o.label ?? '' }))}
      display="chip" filter placeholder={placeholder} className="w-full" />
  )
}

export interface MotifCrud {
  id: string
  libelle: string
  actif: boolean
  roles?: string[]
}

// Page de gestion d'une liste de motifs (libellé + actif, rôles concernés en option), identique à
// la page Motifs d'absence — réutilisée par chaque module ayant sa propre liste (ticket restaurant,
// ticket carburant…). `rolesDisponibles`, si fourni, affiche un sélecteur des rôles concernés par
// chaque motif (vide = visible de tous) ; sans lui, aucune notion de rôle n'apparaît.
export function MotifsAdmin({ titre, sousTitre, motifs, fetchMotifs, onCreer, onModifier, onSupprimer, rolesDisponibles }: {
  titre: ReactNode
  sousTitre: ReactNode
  motifs: MotifCrud[]
  fetchMotifs: () => void
  onCreer: (libelle: string, roles?: string[]) => Promise<void>
  onModifier: (id: string, libelle: string, actif: boolean, roles?: string[]) => Promise<void>
  onSupprimer: (id: string) => Promise<void>
  rolesDisponibles?: { label: string; value: string }[]
}) {
  useEffect(() => { fetchMotifs() }, [])

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<MotifCrud | null>(null)
  const [libelle, setLibelle] = useState('')
  const [actif, setActif] = useState(true)
  const [roles, setRoles] = useState<string[]>([])
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [globalFilter, setGlobalFilter] = useState('')

  const openCreate = () => { setEditing(null); setLibelle(''); setActif(true); setRoles([]); setErr(''); setDialogOpen(true) }
  const openEdit = (m: MotifCrud) => { setEditing(m); setLibelle(m.libelle); setActif(m.actif); setRoles(m.roles ?? []); setErr(''); setDialogOpen(true) }

  const save = async () => {
    if (!libelle.trim()) return
    setSubmitting(true)
    try {
      if (editing) await onModifier(editing.id, libelle.trim(), actif, roles)
      else await onCreer(libelle.trim(), roles)
      setDialogOpen(false)
    } catch {
      setErr("Erreur lors de l'enregistrement")
    } finally {
      setSubmitting(false)
    }
  }

  const confirmDelete = (m: MotifCrud) => {
    confirmDialog({
      message: `Désactiver le motif "${m.libelle}" ?`,
      header: 'Confirmation',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Désactiver',
      rejectLabel: 'Annuler',
      accept: () => onSupprimer(m.id),
    })
  }

  const libelleRole = (v: string) => rolesDisponibles?.find(r => r.value === v)?.label ?? v
  const rolesBody = (m: MotifCrud) => <ListeCompacte valeurs={(m.roles ?? []).map(libelleRole)} vide="Tous" />
  const actifBody = (m: MotifCrud) => (
    <BasculeConfirmee value={m.actif} libelle={`le motif « ${m.libelle} »`}
      onChange={actif => onModifier(m.id, m.libelle, actif, m.roles)} />
  )
  const actionsBody = (m: MotifCrud) => (
    <div className="flex gap-2 justify-content-center">
      <Button icon="pi pi-pencil" text size="small" tooltip="Modifier" tooltipOptions={{ position: 'top' }} onClick={() => openEdit(m)} />
      {m.actif && <Button icon="pi pi-trash" text severity="danger" size="small" tooltip="Supprimer" tooltipOptions={{ position: 'top' }} onClick={() => confirmDelete(m)} />}
    </div>
  )

  return (
    <PageShell
      icon="pi-list"
      title={titre}
      subtitle={sousTitre}
      actions={<Button label="Nouveau motif" icon="pi pi-plus" className="etp-hero-primary" onClick={openCreate} />}
    >
      <ConfirmDialog />
      <div className="etp-card">
        <DataTable className="etp-list" value={motifs} paginator rows={10} rowsPerPageOptions={[10, 25, 50]}
          emptyMessage="Aucun motif enregistré" responsiveLayout="scroll"
          globalFilter={globalFilter} globalFilterFields={['libelle']}
          header={
            <TableToolbar icon="pi-list" title="Liste des motifs" subtitle="Motifs proposés à la création d'une demande"
              search={globalFilter} onSearch={setGlobalFilter} />
          }>
          <Column header="Libellé" field="libelle" />
          {rolesDisponibles && <Column header="Rôles concernés" body={rolesBody} />}
          <Column header="Statut" body={actifBody} align="center" alignHeader="center" />
          <Column header="Actions" body={actionsBody} align="center" alignHeader="center" />
        </DataTable>
      </div>

      <Dialog header={editing ? 'Modifier le motif' : 'Nouveau motif'} visible={dialogOpen}
        onHide={() => setDialogOpen(false)} style={{ width: '25rem' }} draggable={false}
        footer={
          <div className="flex gap-2">
            <Button label="Annuler" outlined className="flex-1" onClick={() => setDialogOpen(false)} />
            <Button label={submitting ? 'Enregistrement…' : 'Enregistrer'} className="flex-1" loading={submitting}
              disabled={!libelle.trim()} onClick={save} />
          </div>
        }>
        <div className="flex flex-column gap-3">
          <div className="field">
            <label className="block text-sm font-medium mb-1">Libellé</label>
            <InputText value={libelle} onChange={e => setLibelle(e.target.value)} className="w-full" autoFocus />
          </div>
          {rolesDisponibles && (
            <div className="field">
              <label className="block text-sm font-medium mb-1">Rôles concernés (vide = visible de tous)</label>
              <MultiSelect value={roles} onChange={e => setRoles(e.value)} options={rolesDisponibles}
                display="chip" filter placeholder="Tous les rôles" className="w-full" />
            </div>
          )}
          {editing && (
            <div className="flex align-items-center gap-2">
              <InputSwitch inputId="actifMotif" checked={actif} onChange={e => setActif(!!e.value)} />
              <label htmlFor="actifMotif" className="text-sm">Actif</label>
            </div>
          )}
          {err && <Message severity="error" text={err} className="w-full" />}
        </div>
      </Dialog>
    </PageShell>
  )
}
