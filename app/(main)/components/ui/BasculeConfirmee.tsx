'use client'
import { useState } from 'react'
import { ConfirmDialog } from 'primereact/confirmdialog'
import OuiNonToggle from './OuiNonToggle'

// Valeur oui/non d'une liste, modifiable directement depuis la ligne : interrupteur vert/rouge
// (OuiNonToggle) qui ouvre une fenêtre de confirmation avant d'enregistrer le changement.
//   <BasculeConfirmee value={d.actif} libelle={`la division « ${d.libelle} »`}
//     onChange={actif => updateDivision(d.id, { ...donnees, actif })} />
// La fenêtre est propre à chaque interrupteur (pas besoin de <ConfirmDialog /> dans la page).
interface Props {
  value: boolean
  /** Enregistre la nouvelle valeur ; une erreur levée laisse la valeur inchangée. */
  onChange: (nouvelleValeur: boolean) => Promise<unknown> | unknown
  /** Objet concerné, pour le message : « la division « Pédagogie » ». */
  libelle: string
  ouiLabel?: string
  nonLabel?: string
  /** Verbes de l'action, ex. Activer / Désactiver (par défaut) ou Rendre obligatoire / facultatif. */
  verbeOui?: string
  verbeNon?: string
  disabled?: boolean
  width?: number
}

export default function BasculeConfirmee({
  value, onChange, libelle, ouiLabel = 'Actif', nonLabel = 'Inactif', verbeOui = 'Activer', verbeNon = 'Désactiver', disabled = false, width,
}: Props) {
  const [ouvert, setOuvert] = useState(false)
  const [enCours, setEnCours] = useState(false)
  const verbe = value ? verbeNon : verbeOui

  const confirmer = async () => {
    setEnCours(true)
    try {
      await onChange(!value)
    } catch {
      /* l'erreur est affichée par la page / le store */
    } finally {
      setEnCours(false)
      setOuvert(false)
    }
  }

  return (
    <>
      <OuiNonToggle value={value} ouiLabel={ouiLabel} nonLabel={nonLabel} width={width}
        disabled={disabled || enCours} onChange={() => setOuvert(true)}
        title={`${verbe} — cliquer pour changer`} />
      <ConfirmDialog
        visible={ouvert}
        onHide={() => !enCours && setOuvert(false)}
        header={`${verbe} ?`}
        message={<span>Voulez-vous vraiment <strong>{verbe.toLowerCase()}</strong> {libelle} ?</span>}
        icon={value ? 'pi pi-ban' : 'pi pi-check-circle'}
        acceptLabel={verbe}
        rejectLabel="Annuler"
        acceptIcon={enCours ? 'pi pi-spin pi-spinner' : value ? 'pi pi-ban' : 'pi pi-check'}
        rejectIcon="pi pi-times"
        acceptClassName={value ? 'p-button-danger' : 'p-button-success'}
        rejectClassName="p-button-outlined"
        accept={confirmer}
        reject={() => setOuvert(false)}
      />
    </>
  )
}
