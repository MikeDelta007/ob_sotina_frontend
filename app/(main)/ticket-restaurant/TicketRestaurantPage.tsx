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

export default function TicketRestaurantPage() {
  const { user } = useContext(UserContext)
  const notificationCounts = useNotificationCounts(!!user)

  const peutValider = aUnDesRoles(user, ['DIRECTEUR', 'ASSISTANTE_DIRECTEUR'])
  // Créer une demande nécessite le rôle supplémentaire TICKET_RESTAURANT (ou être Directeur)
  const peutCreer = aUnDesRoles(user, ['TICKET_RESTAURANT']) || peutValider

  const onglets = [
    peutCreer && { key: 'mes', titre: 'Mes demandes', contenu: <MesTicketsTab /> },
    peutValider && {
      key: 'avalider',
      titre: <>À valider <OngletBadge count={notificationCounts.ticketRestaurant} /></>,
      contenu: <AValiderTab />
    },
    peutValider && { key: 'toutes', titre: 'Toutes les demandes', contenu: <ToutesTab /> },
  ].filter((o): o is Exclude<typeof o, false> => !!o)


  return (
    <PageShell icon="pi-ticket" title="Tickets restaurant"
      subtitle="Cochez les dates et choisissez les agents : le total est calculé à 1 500 FCFA par jour et par agent.">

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
