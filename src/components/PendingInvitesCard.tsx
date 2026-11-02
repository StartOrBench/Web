import { useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, Inbox, Loader2, X } from 'lucide-react'
import type { PendingInvite } from '@/lib/api'
import {
  acceptLeagueInvite,
  declineLeagueInvite,
  getMyPendingInvites,
} from '@/lib/api'

type RowState =
  | { mode: 'idle' }
  | { mode: 'accepting'; teamName: string; submitting: boolean; error?: string }
  | { mode: 'declining' }

/**
 * Lists the signed-in user's own pending league invites (from a commissioner
 * inviting them by email) with inline accept/decline actions.
 */
export default function PendingInvitesCard({
  hideWhenEmpty = false,
}: {
  /** Skip rendering entirely once loaded with no invites — for a flow (like onboarding) where an empty section is just noise. */
  hideWhenEmpty?: boolean
}) {
  const navigate = useNavigate()
  const [invites, setInvites] = useState<Array<PendingInvite>>([])
  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<Record<string, RowState>>({})

  useEffect(() => {
    getMyPendingInvites().then((result) => {
      setInvites(result)
      setLoading(false)
    })
  }, [])

  function rowState(inviteId: string): RowState {
    return rows[inviteId] ?? { mode: 'idle' }
  }

  function setRow(inviteId: string, state: RowState) {
    setRows((prev) => ({ ...prev, [inviteId]: state }))
  }

  async function handleAcceptSubmit(invite: PendingInvite, teamName: string) {
    setRow(invite.inviteId, { mode: 'accepting', teamName, submitting: true })
    const result = await acceptLeagueInvite(invite.inviteId, teamName.trim())
    if (result.ok) {
      navigate({
        to: '/leagues/$leagueId',
        params: { leagueId: String(result.team.leagueId) },
      })
    } else {
      setRow(invite.inviteId, {
        mode: 'accepting',
        teamName,
        submitting: false,
        error: result.error,
      })
    }
  }

  async function handleDecline(invite: PendingInvite) {
    setRow(invite.inviteId, { mode: 'declining' })
    const result = await declineLeagueInvite(invite.inviteId)
    if (result.ok) {
      setInvites((prev) => prev.filter((i) => i.inviteId !== invite.inviteId))
    } else {
      setRow(invite.inviteId, { mode: 'idle' })
    }
  }

  if (!loading && invites.length === 0 && hideWhenEmpty) return null

  return (
    <section className="bg-gray-800 border border-gray-700 rounded-2xl p-6 shadow-lg">
      <h2 className="text-base font-bold text-white flex items-center gap-2 mb-4">
        <Inbox size={17} className="text-green-400" />
        Pending Invites
      </h2>

      {loading ? (
        <Loader2 size={18} className="animate-spin text-gray-500" />
      ) : invites.length === 0 ? (
        <p className="text-sm text-gray-400">
          No one has invited you to a league yet.
        </p>
      ) : (
        <div className="space-y-3">
          {invites.map((invite) => {
            const state = rowState(invite.inviteId)
            return (
              <div
                key={invite.inviteId}
                className="px-4 py-3 rounded-xl bg-gray-900 border border-gray-700"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {invite.leagueName}
                    </p>
                    <p className="text-xs text-gray-400 truncate">
                      Invited by {invite.invitedByUsername}
                    </p>
                  </div>
                  {state.mode !== 'accepting' && (
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() =>
                          setRow(invite.inviteId, {
                            mode: 'accepting',
                            teamName: '',
                            submitting: false,
                          })
                        }
                        className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-green-600 hover:bg-green-500 rounded-lg transition-colors"
                      >
                        <CheckCircle2 size={14} />
                        Accept
                      </button>
                      <button
                        onClick={() => handleDecline(invite)}
                        disabled={state.mode === 'declining'}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-300 hover:text-white bg-gray-800 hover:bg-gray-700 border border-gray-600 disabled:opacity-40 rounded-lg transition-colors"
                      >
                        {state.mode === 'declining' ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <X size={14} />
                        )}
                        Decline
                      </button>
                    </div>
                  )}
                </div>

                {state.mode === 'accepting' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (state.teamName.trim())
                        handleAcceptSubmit(invite, state.teamName)
                    }}
                    className="flex flex-col sm:flex-row gap-2 mt-3"
                  >
                    <input
                      autoFocus
                      value={state.teamName}
                      onChange={(e) =>
                        setRow(invite.inviteId, {
                          ...state,
                          teamName: e.target.value,
                          error: undefined,
                        })
                      }
                      placeholder="Your team name"
                      className="flex-1 px-3 py-1.5 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500 transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={!state.teamName.trim() || state.submitting}
                      className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-green-600 hover:bg-green-500 disabled:opacity-40 rounded-lg transition-colors"
                    >
                      {state.submitting ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        'Confirm'
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRow(invite.inviteId, { mode: 'idle' })}
                      className="px-3 py-1.5 text-sm font-medium text-gray-400 hover:text-white rounded-lg transition-colors"
                    >
                      Cancel
                    </button>
                  </form>
                )}
                {state.mode === 'accepting' && state.error && (
                  <p
                    role="alert"
                    className="flex items-start gap-1.5 text-sm text-amber-300 mt-2"
                  >
                    <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
                    {state.error}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
