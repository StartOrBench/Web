import { type LucideIcon } from 'lucide-react'

interface StatCardProps {
  label: string
  value: string | number
  subValue?: string
  icon: LucideIcon
  iconColor?: string
  trend?: 'up' | 'down' | 'neutral'
}

export default function StatCard({
  label,
  value,
  subValue,
  icon: Icon,
  iconColor = 'text-green-400',
  trend,
}: StatCardProps) {
  return (
    <div className="bg-gray-800 rounded-xl p-4 border border-gray-700 flex items-center gap-4 h-full">
      <div className={`flex-shrink-0 p-3 rounded-lg bg-gray-700 ${iconColor}`}>
        <Icon size={22} />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-gray-400 font-medium uppercase tracking-wide truncate">{label}</p>
        <p className="text-2xl font-bold text-white leading-tight">{value}</p>
        {subValue && (
          <p className={`text-xs mt-0.5 ${
            trend === 'up' ? 'text-green-400' :
            trend === 'down' ? 'text-red-400' :
            'text-gray-400'
          }`}>
            {subValue}
          </p>
        )}
      </div>
    </div>
  )
}
