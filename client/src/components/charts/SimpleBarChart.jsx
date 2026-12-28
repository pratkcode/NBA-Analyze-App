import React from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { axisProps, gridProps, tooltipProps, animate } from './theme'

export default function SimpleBarChart({ data, dataKey = 'value', fill = '#7c5cff', label = 'PPG' }){
  // Tilt labels when there are many bars or long names, so they don't overlap.
  const tilt = data.length > 7 || data.some(d => String(d.name).length > 9)
  // Leave room for the longest tilted label below the chart, and for the first one on the left.
  const labelWidth = name => String(name ?? '').length * 6.5
  const longest = Math.max(0, ...data.map(d => labelWidth(d.name)))
  const axisHeight = tilt ? Math.max(60, Math.ceil(longest * 0.5) + 22) : 30
  const left = tilt ? Math.max(-16, Math.ceil(labelWidth(data[0]?.name) * 0.87) - 70) : -16
  return (
    <div style={{ width: '100%', height: 240 }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left, bottom: 0 }}>
          <CartesianGrid {...gridProps} />
          <XAxis dataKey="name" {...axisProps} interval={0} angle={tilt ? -30 : 0} textAnchor={tilt ? 'end' : 'middle'} height={axisHeight} />
          <YAxis {...axisProps} axisLine={false} />
          <Tooltip {...tooltipProps} cursor={{ fill: 'rgba(255,255,255,0.05)' }} formatter={v => [Number(v).toFixed(1), label]} />
          <Bar dataKey={dataKey} fill={fill} radius={[4, 4, 0, 0]} isAnimationActive={animate} animationDuration={500} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
