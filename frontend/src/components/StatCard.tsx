type StatCardProps = { label: string, value: string }

function StatCard({ label, value }: StatCardProps) {
  return (
    <div className="panel p-3! sm:p-4!">
      <p className="text-xs text-muted sm:text-sm">{label}</p>
      <p className="text-lg font-semibold sm:text-2xl">{value}</p>
    </div>
  )
}

export default StatCard
