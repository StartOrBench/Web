import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type PlayerStatus = 'active' | 'questionable' | 'out' | 'bye'

export const statusConfig: Record<PlayerStatus, { icon: LucideIcon; color: string; label: string }> = {
  active: { icon: CheckCircle2, color: 'text-green-400', label: 'Active' },
  questionable: { icon: AlertCircle, color: 'text-yellow-400', label: 'Questionable' },
  out: { icon: XCircle, color: 'text-red-400', label: 'Out' },
  bye: { icon: XCircle, color: 'text-gray-500', label: 'Bye Week' },
}
