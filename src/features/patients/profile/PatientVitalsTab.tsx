import { useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useVitalsTrend } from '@/shared/api/queries'
import { Button, Card, Skeleton } from '@/shared/ui/primitives'
import { EmptyState } from '@/shared/ui/domain'

export function PatientVitalsTab({ id }: { id: string }) {
  const q = useVitalsTrend(id)
  const [metric, setMetric] = useState<'bp' | 'weight' | 'pulse' | 'spo2'>('bp')
  if (q.isLoading) return <Skeleton className="h-72" />
  const data = q.data ?? []
  if (data.length < 2)
    return (
      <EmptyState
        title="Not enough readings yet"
        description="Trends appear after two or more visits with vitals."
      />
    )
  const lines = {
    bp: [
      { key: 'bpSystolic', name: 'Systolic', color: '#0d9488' },
      { key: 'bpDiastolic', name: 'Diastolic', color: '#7c3aed' },
    ],
    weight: [{ key: 'weightKg', name: 'Weight (kg)', color: '#0d9488' }],
    pulse: [{ key: 'pulse', name: 'Pulse (bpm)', color: '#dc2626' }],
    spo2: [{ key: 'spo2', name: 'SpO₂ (%)', color: '#2563eb' }],
  }[metric]
  return (
    <Card className="grid gap-3 p-4">
      <div className="flex gap-1">
        {(['bp', 'weight', 'pulse', 'spo2'] as const).map((m) => (
          <Button
            key={m}
            size="sm"
            variant={metric === m ? 'default' : 'outline'}
            onClick={() => setMetric(m)}
          >
            {{ bp: 'Blood pressure', weight: 'Weight', pulse: 'Pulse', spo2: 'SpO₂' }[m]}
          </Button>
        ))}
      </div>
      <div className="h-72">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ left: -10, right: 10, top: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="label" fontSize={12} />
            <YAxis fontSize={12} domain={['auto', 'auto']} />
            <Tooltip />
            <Legend formatter={(v) => <span className="text-foreground">{v}</span>} />
            {lines.map((l) => (
              <Line
                key={l.key}
                type="linear"
                dataKey={l.key}
                name={l.name}
                stroke={l.color}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
