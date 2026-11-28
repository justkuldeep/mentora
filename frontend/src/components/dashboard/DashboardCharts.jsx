import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Card } from '../ui/Card';
import { useTheme } from '../../context/ThemeContext';

export function WeeklyActivityChart({ data = [] }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <Card className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
            7-Day Build Activity
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Estimated hands-on minutes & tasks completed
          </p>
        </div>
      </div>

      <div className="h-56 w-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="btltBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={isDark ? '#B5425A' : '#94253B'} />
                <stop offset="100%" stopColor={isDark ? '#5E1423' : '#420D18'} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke={isDark ? '#2A2224' : '#E4D8C6'}
            />
            <XAxis
              dataKey="day"
              tick={{ fontSize: 12, fill: isDark ? '#B5A48F' : '#6E6156' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: isDark ? '#B5A48F' : '#6E6156' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: isDark ? 'rgba(148, 37, 59, 0.14)' : 'rgba(122, 28, 46, 0.08)' }}
              contentStyle={{
                backgroundColor: isDark ? '#141011' : '#FBF8F3',
                borderColor: isDark ? '#32292B' : '#DFD2BE',
                color: isDark ? '#F5EFE6' : '#110E0E',
                borderRadius: '12px',
                fontSize: '12px',
              }}
              formatter={(value, name) => [
                name === 'minutes' ? `${value} min` : `${value} tasks`,
                name === 'minutes' ? 'Build Time' : 'Tasks Done',
              ]}
            />
            <Bar dataKey="minutes" fill="url(#btltBarGrad)" radius={[8, 8, 2, 2]} maxBarSize={36} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export function SkillDistributionChart({ data = [] }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const formatted = data.map((item) => ({
    ...item,
    label: item.category.replace('_', '/').toUpperCase(),
  }));

  return (
    <Card className="h-full flex flex-col">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-[#110E0E] dark:text-[#F5EFE6]">
          Skill Coverage by Domain
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Total skills tracked vs. verified via completed projects
        </p>
      </div>

      {formatted.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-12 text-xs text-slate-500">
          Add skills or finish milestones to unlock your skill distribution chart.
        </div>
      ) : (
        <div className="h-56 w-full flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={formatted}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                horizontal={false}
                stroke={isDark ? '#2A2224' : '#E4D8C6'}
              />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fontSize: 11, fill: isDark ? '#B5A48F' : '#6E6156' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={82}
                tick={{ fontSize: 11, fill: isDark ? '#E5D9C7' : '#282220' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#141011' : '#FBF8F3',
                  borderColor: isDark ? '#32292B' : '#DFD2BE',
                  color: isDark ? '#F5EFE6' : '#110E0E',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey="count"
                name="Tracked Skills"
                fill={isDark ? '#E5D9C7' : '#1A1515'}
                radius={[0, 6, 6, 0]}
                barSize={14}
              />
              <Bar
                dataKey="acquired"
                name="Project-Verified"
                fill={isDark ? '#B5425A' : '#7A1C2E'}
                radius={[0, 6, 6, 0]}
                barSize={14}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
