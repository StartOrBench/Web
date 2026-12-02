import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import JoinByCodeCard from '@/components/JoinByCodeCard'
import PendingInvitesCard from '@/components/PendingInvitesCard'
import { useAuth } from '@/context/AuthContext'

export const Route = createFileRoute('/join-league')({
  component: JoinLeaguePage,
})

function JoinLeaguePage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!user) navigate({ to: '/login', search: { redirect: '/join-league' } })
  }, [user, navigate])

  if (!user) return null

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Join a League</h1>
          <p className="text-sm text-gray-400 mt-1">
            Use an invite code from a commissioner, or respond to an invite that's
            already waiting for you.
          </p>
        </div>

        <JoinByCodeCard />
        <PendingInvitesCard />
      </div>
    </div>
  )
}
