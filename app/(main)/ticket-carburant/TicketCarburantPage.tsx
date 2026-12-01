'use client'
import { useContext } from 'react'
import { TabPanel, TabView } from 'primereact/tabview'
import { UserContext } from '@/app/userContext'
import { aUnDesRoles } from '@/app/rolesUtilisateur'
import { useNotificationCounts } from '@/layout/useNotificationCounts'
import OngletBadge from '@/layout/OngletBadge'
import MesTicketsTab from './MesTicketsTab'
import AValiderTab from './AValiderTab'
import ToutesTab from './ToutesTab'
import { PageShell } from '../components/ui/PageShell'

export default function TicketCarburantPage() {
  const { user } = useContext(UserContext)
  const notificationCounts = useNotificationCounts(!!user)

  // Seul un compte avec le rôle supplémentaire TICKET_CARBURANT peut demander — le CSA et le
  // Directeur ne font que valider.
  const peutCreer = aUnDesRoles(user, ['TICKET_CARBURANT'])
  const peutValider = aUnDesRoles(user, ['CSA', 'DIRECTEUR', 'ASSISTANTE_DIRECTEUR'])

  const onglets = [
    peutCreer && { key: 'mes', titre: 'Mes demandes', contenu: <MesTicketsTab /> },
    peutValider && {
      key: 'avalider',
      titre: <>À valider <OngletBadge count={notificationCounts.ticketCarburant} /></>,
      contenu: <AValiderTab />
    },
    peutValider && { key: 'toutes', titre: 'Toutes les demandes', contenu: <ToutesTab /> },
  ].filter((o): o is Exclude<typeof o, false> => !!o)


  if (onglets.length === 0) return null

  return (
    <PageShell icon="pi-car" title="Tickets carburant"
      subtitle={<>Sélectionnez le trajet (ville de départ, ville d&apos;arrivée) et le nombre de tickets demandé.</>}>

      <TabView>
        {onglets.map(o => (
          <TabPanel key={o.key} header={o.titre}>
            {o.contenu}
          </TabPanel>
        ))}
      </TabView>
    </PageShell>
  )
}
