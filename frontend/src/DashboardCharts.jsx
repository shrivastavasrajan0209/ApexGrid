import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  LineChart,
  Line,
  Legend,
} from 'recharts';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="bg-[#0B0D12]/95 border border-[#2A3347] rounded-lg px-3 py-2 text-xs shadow-xl">
      <div className="font-bold text-white mb-1">
        {payload[0]?.payload?.fullName || label}
      </div>
      {payload.map((p, i) => (
        <div key={i} className="flex justify-between gap-4 font-mono text-[#CBD5E1]">
          <span>{p.name}</span>
          <span className="font-bold text-white">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardCharts({
  type,
  data,
  driverA,
  driverB,
}) {
  if (type === 'drivers') {
    return (
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ left: 0, right: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E2536" horizontal={false} />
            <XAxis
              type="number"
              stroke="#64748B"
              tick={{ fill: '#94A3B8', fontSize: 11 }}
            />
            <YAxis
              dataKey="name"
              type="category"
              stroke="#64748B"
              tick={{ fill: '#FFF', fontSize: 11, fontFamily: 'monospace' }}
              width={42}
            />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="points" radius={[0, 6, 6, 0]} barSize={18}>
              {data.map((d, idx) => (
                <Cell key={idx} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (type === 'head-to-head') {
    return (
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E2536" />
            <XAxis dataKey="round" stroke="#64748B" />
            <YAxis reversed domain={[1, 20]} stroke="#64748B" />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Line
              type="monotone"
              dataKey={driverA.Driver.code || 'A'}
              stroke="#3671C6"
              strokeWidth={2.5}
            />
            <Line
              type="monotone"
              dataKey={driverB.Driver.code || 'B'}
              stroke="#FF8000"
              strokeWidth={2.5}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return null;
}
