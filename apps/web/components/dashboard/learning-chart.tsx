'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useDashboard } from './dashboard-provider';
import { SectionHeader } from './primitives';

export function LearningChart() {
  const { state, theme } = useDashboard();
  const [days, setDays] = useState(7);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const data = useMemo(() => {
    const newest = Math.max(...state.activities.map((item) => new Date(item.createdAt).getTime()));
    const end = new Date(newest);
    end.setUTCHours(0, 0, 0, 0);
    return Array.from({ length: days }, (_, index) => {
      const date = new Date(end.getTime() - (days - index - 1) * 86400000);
      const key = date.toISOString().slice(0, 10);
      return {
        date: date.toLocaleDateString('en-GB', {
          weekday: days === 7 ? 'short' : undefined,
          day: days === 7 ? undefined : 'numeric',
          month: days === 7 ? undefined : 'short',
          timeZone: 'UTC',
        }),
        activities: state.activities.filter(
          (item) => item.category === 'Learning' && item.createdAt.slice(0, 10) === key,
        ).length,
      };
    });
  }, [days, state.activities]);
  const total = data.reduce((sum, item) => sum + item.activities, 0);
  return (
    <div className="d-learning-chart">
      <SectionHeader
        title="Small steps. Real momentum."
        description="Sample learning activity in the current demonstration."
      >
        <select
          aria-label="Activity chart period"
          value={days}
          onChange={(event) => setDays(Number(event.target.value))}
        >
          <option value={7}>7 days</option>
          <option value={30}>30 days</option>
        </select>
      </SectionHeader>
      <div className="d-chart-summary">
        <strong>{total}</strong>
        <span>
          sample learning activities
          <br />
          <small>Based on the local timeline</small>
        </span>
      </div>
      <div
        className="d-chart"
        role="img"
        aria-label={`${total} demonstration learning activities over ${days} days. Values: ${data.map((item) => `${item.date}: ${item.activities}`).join(', ')}`}
      >
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={data} margin={{ top: 8, right: 4, left: -30, bottom: 0 }}>
              <defs>
                <linearGradient id="studentActivityFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#397bff" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#397bff" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={theme === 'dark' ? '#283a54' : '#edf1f7'} vertical={false} />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                minTickGap={30}
                tick={{ fontSize: 12, fill: theme === 'dark' ? '#a2b2c9' : '#718096' }}
                dy={7}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                tick={{ fontSize: 12, fill: theme === 'dark' ? '#a2b2c9' : '#718096' }}
              />
              <Tooltip
                contentStyle={{
                  background: theme === 'dark' ? '#142138' : '#fff',
                  border: '1px solid #a2b2c940',
                  borderRadius: 8,
                  fontSize: 12,
                  color: theme === 'dark' ? '#e2ebf7' : '#172b45',
                }}
                formatter={(value) => [value, 'Sample activities']}
              />
              <Area
                type="monotone"
                dataKey="activities"
                stroke="#397bff"
                strokeWidth={2.5}
                fill="url(#studentActivityFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="d-skeleton d-chart-skeleton" />
        )}
      </div>
    </div>
  );
}
