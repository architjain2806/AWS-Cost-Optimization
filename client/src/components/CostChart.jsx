import React, { useMemo } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler
} from 'chart.js'
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler)

export default function CostChart({ series }) {
  const labels = series.map(s => s.label)

  const data = useMemo(() => ({
    labels,
    datasets: [
      {
        label: 'Total Cost ($)',
        data: series.map(s => s.value),
        tension: 0.35,
        fill: true,
        borderWidth: 3,
        pointRadius: 6,
        pointHoverRadius: 8,
        pointBackgroundColor: '#fff',
        pointBorderWidth: 3,
        // scriptable colors (gradient) - will be resolved by Chart.js at draw time
        borderColor: (context) => {
          const chart = context.chart
          const ctx = chart.ctx
          const gradient = ctx.createLinearGradient(0, 0, chart.width, 0)
          gradient.addColorStop(0, 'rgba(99,102,241,1)')   // indigo
          gradient.addColorStop(1, 'rgba(236,72,153,1)')   // pink
          return gradient
        },
        backgroundColor: (context) => {
          const chart = context.chart
          const ctx = chart.ctx
          const gradient = ctx.createLinearGradient(0, 0, 0, chart.height)
          gradient.addColorStop(0, 'rgba(99,102,241,0.28)')
          gradient.addColorStop(0.5, 'rgba(168,85,247,0.12)')
          gradient.addColorStop(1, 'rgba(236,72,153,0.04)')
          return gradient
        }
      }
    ]
  }), [series])

  const options = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        enabled: true,
        callbacks: {
          label: (ctx) => {
            const v = ctx.parsed.y ?? ctx.raw
            return ` $${Number(v).toFixed(2)}`
          }
        },
        backgroundColor: 'rgba(15,23,42,0.95)',
        titleColor: '#fff',
        bodyColor: '#fff'
      }
    },
    interaction: { mode: 'index', intersect: false },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: 'rgba(226,232,240,0.8)' }
      },
      y: {
        grid: { color: 'rgba(148,163,184,0.08)' },
        ticks: {
          callback: (v) => `$${v}`,
          color: 'rgba(226,232,240,0.8)'
        }
      }
    }
  }), [])

  return (
    <div style={{height:320}}>
      <Line data={data} options={options} />
    </div>
  )
}
