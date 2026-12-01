'use client'
import ProtectedRoute from '@/layout/ProtectedRoute'
import MotifsTab from '../MotifsTab'

export default function Page() {
  return (
    <ProtectedRoute allowedRoles={['ADMIN', 'CSA', 'DIRECTEUR', 'CHEF_COMPTABLE']}>
      <MotifsTab />
    </ProtectedRoute>
  )
}
