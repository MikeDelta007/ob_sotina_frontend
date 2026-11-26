'use client'
import { aUnDesRoles } from '@/app/rolesUtilisateur'
import { useContext, useEffect, useRef, useState } from 'react'
import { saveAs } from 'file-saver'
import axiosInstance from '@/app/api/axiosInstance'
import { UserContext } from '@/app/userContext'
import { Button } from 'primereact/button'
import { Card } from 'primereact/card'
import { Column } from 'primereact/column'
import { DataTable } from 'primereact/datatable'
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog'
import { Dialog } from 'primereact/dialog'
import { Dropdown } from 'primereact/dropdown'
import { InputNumber } from 'primereact/inputnumber'
import { InputText } from 'primereact/inputtext'
import { Message } from 'primereact/message'
import { SelectButton } from 'primereact/selectbutton'
import { TabPanel, TabView } from 'primereact/tabview'
import { Tag } from 'primereact/tag'
import { Toast } from 'primereact/toast'
import { useCaisseStore } from './useCaisseStore'
import { useMandatementStore } from './useMandatementStore'
import { fmt, SEUIL_ALERTE, MOIS_OPTIONS, type Mandatement, type Approvisionnement } from './types'
import MandatementModal from './MandatementModal'
import CaisseGestionModal from './CaisseGestionModal'
import ReliquatsTab from './ReliquatsTab'
import MotifsTab from './MotifsTab'

const FILES_ORIGIN = (axiosInstance.defaults.baseURL ?? '').replace(/\/?api\/v1\/?$/, '')

const TYPE_OPTIONS = [
  { label: 'Tous types', value: 'TOUS' },
  { label: 'Simple', value: 'SIMPLE' },
  { label: 'Cumulatif', value: 'CUMULATIF' },
]
const MODE_OPTIONS = [
  { label: 'Tous modes', value: 'TOUS' },
  { label: 'Espèces', value: 'ESPECES' },
  { label: 'Chèque', value: 'CHEQUE' },
]
const PERIODE_OPTIONS = [
  { label: 'Toutes', value: 'TOUTES' },
  { label: 'Année', value: 'ANNEE' },
  { label: 'Mois', value: 'MOIS' },
  { label: 'Semaine', value: 'SEMAINE' },
]
const ANNEE_OPTIONS = Array.from({ length: 10 }, (_, i) => {
  const y = new Date().getFullYear() - i
  return { label: String(y), value: y }
})

export default function CaisseAvancePage() {
  const { caisse, mandatements, approvisionnements, loading, error,
          fetchCaisse, fetchMotifs, fetchAllMotifs, fetchMandatements, fetchApprovisionnements,
          showApprovisionnementModal, openApprovisionnementModal, closeApprovisionnementModal,
          annulerMandatement, annulerLoadingId,
          periodeType, periodeAnnee, periodeMois, periodeSemaine,
          setPeriodeType, setPeriodeAnnee, setPeriodeMois, setPeriodeSemaine, periodeParams } = useCaisseStore()
  const { openModal } = useMandatementStore()
  const { user } = useContext(UserContext)
  const aRole = (r: string) => aUnDesRoles(user, [r])
  // Création de mandatements : réservée aux comptables (CSA/Directeur : lecture seule)
  const peutCreerMandatement = aRole('CHEF_COMPTABLE') || aRole('AGENT_COMPTABLE') || aRole('ADMIN')
  // Approvisionnement : Chef comptable uniquement, Directeur en suppléance — ni l'Agent
  // comptable, ni même l'Admin n'y ont accès.
  const peutApprovisionner = aRole('CHEF_COMPTABLE') || aRole('DIRECTEUR')
  // Motifs : CRUD réservé au Directeur, au CSA, à l'Admin et au Chef comptable
  const peutGererMotifs = aRole('CHEF_COMPTABLE') || aRole('ADMIN') || aRole('CSA') || aRole('DIRECTEUR')
  // Payer un reliquat : réservé aux comptables
  const peutPayerReliquat = aRole('CHEF_COMPTABLE') || aRole('AGENT_COMPTABLE') || aRole('ADMIN')
  // Annuler un mandatement : réservé au Directeur (Admin en suppléance)
  const peutAnnulerMandatement = aRole('DIRECTEUR')
  // Décharge de l'expression de besoin ayant donné lieu à la facture — même portée que
  // l'onglet Traitées des expressions de besoin (CHEF_COMPTABLE/AGENT_COMPTABLE)
  const peutDecharge = aRole('CHEF_COMPTABLE') || aRole('AGENT_COMPTABLE') || aRole('ADMIN')
  const [search, setSearch]     = useState('')
  const [filterType, setFilterType] = useState('TOUS')
  const [filterMode, setFilterMode] = useState('TOUS')
  const [exportingApprov, setExportingApprov] = useState(false)
  const [exportingMandatements, setExportingMandatements] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [downloadingDechargeId, setDownloadingDechargeId] = useState<string | null>(null)
  const [piecesMandatement, setPiecesMandatement] = useState<Mandatement | null>(null)
  const [globalFilterApprov, setGlobalFilterApprov] = useState('')
  const toast = useRef<Toast>(null)

  useEffect(() => {
    fetchCaisse()
    fetchMotifs()
    fetchAllMotifs()
    fetchMandatements()
    fetchApprovisionnements()
  }, [])

  const solde        = caisse?.montant ?? 0
  const alerteSolde  = solde > 0 && solde <= SEUIL_ALERTE
  const caisseVide   = solde === 0

  const filtered = mandatements.filter(m => {
    const matchSearch = !search ||
      m.factures.some(f =>
        f.numero?.toLowerCase().includes(search.toLowerCase()) ||
        f.motifLibelle?.toLowerCase().includes(search.toLowerCase()))
    const matchType = filterType === 'TOUS' || m.type === filterType
    const matchMode = filterMode === 'TOUS' || m.modePaiement === filterMode
    return matchSearch && matchType && matchMode
  })

  const totalDecaisse = mandatements
    .filter(m => m.modePaiement === 'ESPECES' && m.decaisse)
    .reduce((s, m) => s + (m.montantDecaisse ?? 0), 0)

  const reliquatsEnAttente = mandatements.filter(m =>
    m.typePaiement === 'AVANCE' && (m.montantReliquat ?? 0) > 0 && !m.reliquatPaye).length

  const downloadDecaissement = async (id: string) => {
    setDownloadingId(id)
    try {
      const { data } = await axiosInstance.get(`mandatement/${id}/decaissement.pdf`,
        { responseType: 'blob' })
      saveAs(data, `decaissement_${id}.pdf`)
    } catch {
      toast.current?.show({ severity: 'error', summary: 'Erreur', detail: 'Téléchargement du décaissement impossible' })
    } finally {
      setDownloadingId(null)
    }
  }

  const downloadDecharge = async (expressionBesoinId: string) => {
    setDownloadingDechargeId(expressionBesoinId)
    try {
      const { data } = await axiosInstance.get(`expression-besoin/${expressionBesoinId}/decharge.pdf`,
        { responseType: 'blob' })
      saveAs(data, `decharge_${expressionBesoinId}.pdf`)
    } catch {
      toast.current?.show({ severity: 'error', summary: 'Erreur', detail: 'Téléchargement de la décharge impossible' })
    } finally {
      setDownloadingDechargeId(null)
    }
  }

  const exportMandatements = async () => {
    setExportingMandatements(true)
    try {
      const { data } = await axiosInstance.get('mandatement/export.xlsx',
        { responseType: 'blob', params: periodeParams() })
      saveAs(data, 'mandatements_caisse_avance.xlsx')
    } catch {
      toast.current?.show({ severity: 'error', summary: 'Erreur', detail: 'Export des mandatements impossible' })
    } finally {
      setExportingMandatements(false)
    }
  }

  const exportApprovisionnements = async () => {
    setExportingApprov(true)
    try {
      const { data } = await axiosInstance.get('caisse-avance/approvisionnements/export.xlsx',
        { responseType: 'blob', params: periodeParams() })
      saveAs(data, 'approvisionnements_caisse_avance.xlsx')
    } catch {
      toast.current?.show({ severity: 'error', summary: 'Erreur', detail: 'Export des approvisionnements impossible' })
    } finally {
      setExportingApprov(false)
    }
  }

  const approvMontantBody = (a: Approvisionnement) => <strong className="text-green-600">+{fmt(a.montant)}</strong>
  const approvSoldeAvantBody = (a: Approvisionnement) => fmt(a.soldeAvant)
  const approvSoldeApresBody = (a: Approvisionnement) => <strong>{fmt(a.soldeApres)}</strong>
  const approvDateBody = (a: Approvisionnement) => (
    <span className="text-color-secondary text-sm">
      {a.date ? new Date(a.date).toLocaleDateString('fr-FR') : '—'}
    </span>
  )
  const approvCreeParBody = (a: Approvisionnement) => <Tag severity="secondary" value={a.creePar} />

  const totalApprovisionne = approvisionnements.reduce((s, a) => s + (a.montant ?? 0), 0)

  const facturesBody = (m: Mandatement) => (
    <div className="flex flex-column gap-1">
      {m.factures.map(f => (
        <span key={f.numero} className="font-mono text-sm text-primary">{f.numero}</span>
      ))}
    </div>
  )

  const dechargeBody = (m: Mandatement) => {
    if (m.annule) return null
    const ids = m.factures.map(f => f.expressionBesoinId).filter((id): id is string => !!id)
    if (!ids.length) return null
    return (
      <div className="flex flex-column gap-1 align-items-center">
        {ids.map(id => (
          <Button key={id} icon="pi pi-file-pdf" text rounded size="small"
            tooltip="Télécharger la décharge de l'expression de besoin"
            loading={downloadingDechargeId === id}
            onClick={() => downloadDecharge(id)} />
        ))}
      </div>
    )
  }

  const motifsBody = (m: Mandatement) => (
    <div className="flex flex-column gap-1">
      {m.factures.map(f => (
        <span key={f.numero} className="text-sm">
          {f.motifLibelle ?? '—'}{' '}
          {m.type === 'CUMULATIF' && <span className="text-color-secondary">({fmt(f.montant)})</span>}
        </span>
      ))}
    </div>
  )

  const beneficiairesBody = (m: Mandatement) => (
    m.type === 'SIMPLE'
      ? (m.beneficiaire || '—')
      : (
        <div className="flex flex-column gap-1">
          {m.factures.map(f => (
            <span key={f.numero} className="text-sm">{f.beneficiaire || '—'}</span>
          ))}
        </div>
      )
  )

  const typeBody = (m: Mandatement) => (
    <Tag severity={m.type === 'SIMPLE' ? 'info' : 'warning'}
      value={m.type === 'SIMPLE' ? 'Simple' : `Cumulatif (${m.factures.length})`} />
  )

  const avanceBody = (m: Mandatement) =>
    m.typePaiement === 'AVANCE' && m.montantAvance ? fmt(m.montantAvance) : '—'

  const reliquatBody = (m: Mandatement) => {
    if (m.typePaiement !== 'AVANCE' || !m.montantReliquat) return '—'
    return (
      <div className="flex align-items-center justify-content-end gap-2 flex-wrap">
        <span>{fmt(m.montantReliquat)}</span>
        {m.reliquatPaye && m.modePaiementReliquat && (
          <Tag severity={m.modePaiementReliquat === 'ESPECES' ? 'success' : 'warning'}
            icon={m.modePaiementReliquat === 'ESPECES' ? 'pi pi-money-bill' : 'pi pi-credit-card'}
            value={m.modePaiementReliquat === 'ESPECES' ? 'Espèces' : 'Chèque'} />
        )}
        <Tag severity={m.reliquatPaye ? 'success' : 'warning'} value={m.reliquatPaye ? 'Payé' : 'En attente'} />
      </div>
    )
  }

  const modeBody = (m: Mandatement) => (
    <Tag severity={m.modePaiement === 'ESPECES' ? 'success' : 'warning'}
      icon={m.modePaiement === 'ESPECES' ? 'pi pi-money-bill' : 'pi pi-credit-card'}
      value={m.modePaiement === 'ESPECES' ? 'Espèces' : 'Chèque'} />
  )

  const piecesBody = (m: Mandatement) => {
    const nbPieces = m.factures.reduce((s, f) => s + (f.urlPiecesJustificatives ? 1 : 0), 0)
      + (m.urlPiecesJustificativesReliquat ? 1 : 0)
    return (
      <Button label={`Pièces (${nbPieces})`} icon="pi pi-folder-open" size="small" outlined
        onClick={() => setPiecesMandatement(m)} />
    )
  }

  const dateBody = (m: Mandatement) => (
    <span className="text-color-secondary text-sm">
      {new Date(m.dateCreation).toLocaleDateString('fr-FR')}
    </span>
  )

  const statutBody = (m: Mandatement) => (
    m.annule
      ? <Tag severity="danger" value="Annulé" />
      : <Tag severity="success" value="Actif" />
  )

  const confirmAnnuler = (m: Mandatement) => {
    confirmDialog({
      message: `Annuler ce mandatement ? Le montant décaissé (${fmt((m.montantDecaisse ?? 0) + (m.reliquatPaye && m.modePaiementReliquat === 'ESPECES' ? (m.montantReliquat ?? 0) : 0))}) sera restitué à la caisse si réglé en espèces. Cette action est irréversible.`,
      header: 'Confirmation',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Annuler le mandatement',
      acceptClassName: 'p-button-danger',
      rejectLabel: 'Retour',
      accept: async () => {
        try {
          await annulerMandatement(m.id)
          toast.current?.show({ severity: 'success', summary: 'Office du Bac', detail: 'Mandatement annulé', life: 4000 })
        } catch {
          toast.current?.show({ severity: 'error', summary: 'Erreur', detail: "Annulation impossible", life: 4000 })
        }
      },
    })
  }

  const annulerBody = (m: Mandatement) => (
    !m.annule && peutAnnulerMandatement && (
      <Button icon="pi pi-times-circle" label="Annuler" severity="danger" size="small" outlined
        loading={annulerLoadingId === m.id} onClick={() => confirmAnnuler(m)} />
    )
  )

  return (
    <div className="card">
      <Toast ref={toast} />
      <ConfirmDialog />

      {/* Header */}
      <div className="flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div>
          <h3 className="m-0">Gestion comptabilité</h3>
          <p className="text-color-secondary mt-1 mb-0">Gestion des mandatements et décaissements</p>
        </div>
        {(peutApprovisionner || peutCreerMandatement) && (
          <div className="flex gap-2 flex-wrap">
            {peutApprovisionner && (
              <Button label="Approvisionner" icon="pi pi-wallet" outlined onClick={() => openApprovisionnementModal()} />
            )}
            {peutCreerMandatement && (
              <>
                <Button label="Simple" icon="pi pi-plus" onClick={() => openModal('SIMPLE')} />
                <Button label="Cumulatif" icon="pi pi-plus" severity="help" onClick={() => openModal('CUMULATIF')} />
              </>
            )}
          </div>
        )}
      </div>

      {/* Filtre période — s'applique aux mandatements et approvisionnements (écran + Excel) */}
      <div className="flex flex-wrap align-items-end gap-3 mb-4">
        <div>
          <label className="block text-sm text-color-secondary mb-1">Période</label>
          <SelectButton value={periodeType} onChange={e => e.value && setPeriodeType(e.value)} options={PERIODE_OPTIONS} />
        </div>
        {periodeType !== 'TOUTES' && (
          <div>
            <label className="block text-sm text-color-secondary mb-1">Année</label>
            <Dropdown filter value={periodeAnnee} options={ANNEE_OPTIONS} onChange={e => setPeriodeAnnee(e.value)} />
          </div>
        )}
        {periodeType === 'MOIS' && (
          <div>
            <label className="block text-sm text-color-secondary mb-1">Mois</label>
            <Dropdown filter value={periodeMois} options={MOIS_OPTIONS} onChange={e => setPeriodeMois(e.value)} />
          </div>
        )}
        {periodeType === 'SEMAINE' && (
          <div>
            <label className="block text-sm text-color-secondary mb-1">Semaine (1-53)</label>
            <InputNumber value={periodeSemaine} min={1} max={53} showButtons
              onValueChange={e => setPeriodeSemaine(e.value ?? 1)} style={{ width: '8rem' }} />
          </div>
        )}
      </div>

      {/* Alertes */}
      {caisseVide && (
        <Message severity="error" className="w-full mb-3" content={
          <div className="flex align-items-center justify-content-between w-full p-2">
            <div>
              <div className="font-medium">Caisse épuisée</div>
              <div className="text-sm">Approvisionnez la caisse avant tout décaissement.</div>
            </div>
            {peutApprovisionner && (
              <Button label="Approvisionner" size="small" severity="danger" onClick={() => openApprovisionnementModal()} />
            )}
          </div>
        } />
      )}

      {alerteSolde && !caisseVide && (
        <Message severity="warn" className="w-full mb-3" content={
          <div className="p-2">
            Solde faible — en dessous de {fmt(SEUIL_ALERTE)}
            {caisse?.dateDepuisSeuilBas && (
              <> depuis le <strong>{new Date(caisse.dateDepuisSeuilBas).toLocaleDateString('fr-FR')}</strong></>
            )}
          </div>
        } />
      )}

      {error && <Message severity="error" className="w-full mb-3" text={error} />}

      {/* KPIs */}
      <div className="grid mb-2">
        <div className="col-12 md:col-3">
          <Card>
            <span className="block text-color-secondary text-sm mb-1">Solde caisse</span>
            <span className={`text-2xl font-bold ${caisseVide ? 'text-red-500' : alerteSolde ? 'text-orange-500' : ''}`}>
              {loading ? '…' : fmt(solde)}
            </span>
            {caisse?.date && (
              <span className="block text-color-secondary text-xs mt-1">
                au {new Date(caisse.date).toLocaleDateString('fr-FR')}
              </span>
            )}
          </Card>
        </div>

        <div className="col-12 md:col-3">
          <Card>
            <span className="block text-color-secondary text-sm mb-1">Total décaissé (espèces)</span>
            <span className="text-2xl font-bold">{fmt(totalDecaisse)}</span>
            <span className="block text-color-secondary text-xs mt-1">
              {mandatements.filter(m => m.decaisse && m.modePaiement === 'ESPECES').length} opération(s)
            </span>
          </Card>
        </div>

        <div className="col-12 md:col-3">
          <Card>
            <span className="block text-color-secondary text-sm mb-1">Mandatements</span>
            <span className="text-2xl font-bold">{mandatements.length}</span>
            <span className="block text-color-secondary text-xs mt-1">
              {mandatements.filter(m => m.type === 'SIMPLE').length} simples ·{' '}
              {mandatements.filter(m => m.type === 'CUMULATIF').length} cumulatifs
            </span>
          </Card>
        </div>

        <div className="col-12 md:col-3">
          <Card>
            <span className="block text-color-secondary text-sm mb-1">Reliquats en attente</span>
            <span className={`text-2xl font-bold ${reliquatsEnAttente > 0 ? 'text-orange-500' : ''}`}>
              {reliquatsEnAttente}
            </span>
            <span className="block text-color-secondary text-xs mt-1">à payer</span>
          </Card>
        </div>
      </div>

      <TabView>
        <TabPanel header="Mandatements" leftIcon="pi pi-list mr-2">
          <DataTable value={filtered} paginator rows={10} rowsPerPageOptions={[10, 25, 50]}
            loading={loading} emptyMessage="Aucun mandatement enregistré" responsiveLayout="scroll"
            header={
              <div className="flex flex-wrap gap-2 align-items-center justify-content-between">
                <span className="p-input-icon-left flex-1" style={{ minWidth: 220 }}>
                  <i className="pi pi-search" />
                  <InputText value={search} onChange={e => setSearch(e.target.value)}
                    placeholder="Rechercher par numéro ou motif…" className="w-full" />
                </span>
                <Dropdown filter value={filterType} options={TYPE_OPTIONS} onChange={e => setFilterType(e.value)} />
                <Dropdown filter value={filterMode} options={MODE_OPTIONS} onChange={e => setFilterMode(e.value)} />
                <Button label="Exporter" icon="pi pi-file-excel" outlined
                  loading={exportingMandatements} onClick={exportMandatements} />
              </div>
            }
          >
            <Column header="N° Facture(s)" body={facturesBody} />
            <Column header="Motif(s)" body={motifsBody} />
            <Column header="Type" body={typeBody} align="center" alignHeader="center" />
            <Column header="Total" field="montantTotal" body={(m: Mandatement) => <strong>{fmt(m.montantTotal)}</strong>} align="right" alignHeader="right" />
            <Column header="Avance" body={avanceBody} align="right" alignHeader="right" />
            <Column header="Reliquat" body={reliquatBody} align="right" alignHeader="right" />
            <Column header="Mode" body={modeBody} align="center" alignHeader="center" />
            <Column header="Bénéficiaire" body={beneficiairesBody} />
            <Column header="Pièces & PDF" body={piecesBody} align="center" alignHeader="center" />
            <Column header="Date" body={dateBody} />
            <Column header="Statut" body={statutBody} align="center" alignHeader="center" />
            {peutAnnulerMandatement && <Column header="Actions" body={annulerBody} align="center" alignHeader="center" />}
            {peutDecharge && <Column header="Décharge" body={dechargeBody} align="center" alignHeader="center" />}
          </DataTable>
        </TabPanel>

        <TabPanel header="Approvisionnements" leftIcon="pi pi-wallet mr-2">
          <div className="flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
            <p className="text-color-secondary m-0">
              {approvisionnements.length} opération(s) · total approvisionné {fmt(totalApprovisionne)}
            </p>
            <Button label="Exporter" icon="pi pi-file-excel" outlined
              loading={exportingApprov} onClick={exportApprovisionnements} />
          </div>

          <DataTable value={approvisionnements} paginator rows={10} rowsPerPageOptions={[10, 25, 50]}
            emptyMessage="Aucun approvisionnement enregistré" responsiveLayout="scroll"
            globalFilter={globalFilterApprov} globalFilterFields={['description', 'creePar']}
            header={
              <div className="flex justify-content-end">
                <span className="p-input-icon-left">
                  <i className="pi pi-search" />
                  <InputText value={globalFilterApprov} onChange={e => setGlobalFilterApprov(e.target.value)} placeholder="Rechercher…" />
                </span>
              </div>
            }>
            <Column header="Date" body={approvDateBody} />
            <Column header="Montant ajouté" body={approvMontantBody} align="right" alignHeader="right" />
            <Column header="Solde avant" body={approvSoldeAvantBody} align="right" alignHeader="right" />
            <Column header="Solde après" body={approvSoldeApresBody} align="right" alignHeader="right" />
            <Column header="Description" field="description" body={(a: Approvisionnement) => a.description || '—'} />
            <Column header="Créé par" body={approvCreeParBody} align="center" alignHeader="center" />
          </DataTable>
        </TabPanel>

        <TabPanel header="Reliquats à payer" leftIcon="pi pi-hourglass mr-2">
          <ReliquatsTab lectureSeule={!peutPayerReliquat} />
        </TabPanel>

        <TabPanel header="Motifs" leftIcon="pi pi-tags mr-2">
          <MotifsTab lectureSeule={!peutGererMotifs} />
        </TabPanel>
      </TabView>

      <MandatementModal />
      <CaisseGestionModal open={showApprovisionnementModal} onClose={closeApprovisionnementModal} />

      <Dialog header="Pièces & PDF" visible={!!piecesMandatement} onHide={() => setPiecesMandatement(null)}
        style={{ width: '30rem' }} draggable={false}>
        {piecesMandatement && (
          <div className="flex flex-column gap-3">
            <Button label="Télécharger le décaissement" icon="pi pi-download" className="w-full"
              loading={downloadingId === piecesMandatement.id}
              onClick={() => downloadDecaissement(piecesMandatement.id)} />

            {piecesMandatement.factures.map(f => (
              <div key={f.numero} className="card m-0">
                <p className="font-medium mt-0 mb-2">{f.numero}</p>
                {piecesMandatement.type === 'CUMULATIF' && (
                  <p className="text-sm text-color-secondary mt-0 mb-2">
                    Bénéficiaire : {f.beneficiaire || '—'}
                  </p>
                )}
                <div className="flex gap-2 flex-wrap">
                  {f.urlPiecesJustificatives ? (
                    <a href={`${FILES_ORIGIN}${f.urlPiecesJustificatives}`} target="_blank" rel="noreferrer" title="Pièces justificatives PDF">
                      <Tag severity="secondary" icon="pi pi-file-pdf" value="Pièces justificatives" />
                    </a>
                  ) : (
                    <span className="text-color-secondary text-sm">Aucune pièce jointe</span>
                  )}
                </div>
              </div>
            ))}

            {piecesMandatement.reliquatPaye && piecesMandatement.modePaiementReliquat === 'CHEQUE' && (
              <div className="card m-0">
                <p className="font-medium mt-0 mb-2">Paiement du reliquat (chèque)</p>
                <div className="flex gap-2 flex-wrap">
                  {piecesMandatement.urlPiecesJustificativesReliquat && (
                    <a href={`${FILES_ORIGIN}${piecesMandatement.urlPiecesJustificativesReliquat}`} target="_blank" rel="noreferrer" title="Pièces justificatives PDF">
                      <Tag severity="secondary" icon="pi pi-file-pdf" value="Pièces justificatives" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  )
}
