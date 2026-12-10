type StatCardProps = { label: string, value: string }

function StatCard({ label, value }: StatCardProps) {
  return (
    <div className="panel stat-card p-3! sm:p-4!">
      <p className="text-xs text-muted sm:text-sm">{label}</p>
      <p className="text-xl font-bold tracking-tight sm:text-3xl">{value}</p>
    </div>
  )
}

export default StatCard
