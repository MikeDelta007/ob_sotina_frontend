'use client'
import { useEffect } from 'react'
import ProtectedRoute from '@/layout/ProtectedRoute'
import { useCaisseStore } from '../useCaisseStore'
import MotifsTab from '../MotifsTab'

function Contenu() {
  const { fetchAllMotifs } = useCaisseStore()
  useEffect(() => { fetchAllMotifs() }, [])
  return (
    <MotifsTab pleinePage />
  )
}

export default function Page() {
  return (
    <ProtectedRoute allowedRoles={['ADMIN', 'CSA', 'DIRECTEUR', 'CHEF_COMPTABLE']}>
      <Contenu />
    </ProtectedRoute>
  )
}
