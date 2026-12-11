'use client';

import React, { useMemo, useState } from 'react';
import type { IndexSeriesPoint, MarketRange } from '@/lib/market/live-market';

interface LiveRealtyChartProps {
  dataPoints: IndexSeriesPoint[];
  range: MarketRange;
  onRangeChange?: (r: MarketRange) => void;
  compact?: boolean;
  accentColor?: string;
  loading?: boolean;
}

const RANGES: Array<{ key: MarketRange; label: string }> = [
  { key: '1mo', label: '1M' },
  { key: '3mo', label: '3M' },
  { key: '6mo', label: '6M' },
  { key: '1y', label: '1Y' },
];

export default function LiveRealtyChart({
  dataPoints,
  range,
  onRangeChange,
  compact = false,
  accentColor = '#008F5A',
  loading = false,
}: LiveRealtyChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const chart = useMemo(() => {
    const width = compact ? 340 : 760;
    const height = compact ? 132 : 220;
    const padL = compact ? 38 : 54;
    const padR = 12;
    const padT = 14;
    const padB = 18;

    if (!dataPoints.length) {
      return { width, height, padL, padR, padT, padB, linePath: '', areaPath: '', pts: [], yTicks: [], xLabels: [] };
    }

    const vals = dataPoints.map((d) => d.value);
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const padSpan = Math.max(5, (rawMax - rawMin) * 0.14);
    const minY = Math.floor(rawMin - padSpan);
    const maxY = Math.ceil(rawMax + padSpan);
    const spanY = Math.max(1, maxY - minY);

    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const pts = dataPoints.map((d, i) => {
      const x = dataPoints.length === 1 ? padL + plotW / 2 : padL + (i / (dataPoints.length - 1)) * plotW;
      const y = padT + (1 - (d.value - minY) / spanY) * plotH;
      return { ...d, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    });

    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    const baseLineY = padT + plotH;
    const areaPath = pts.length
      ? `${linePath} L ${pts[pts.length - 1].x} ${baseLineY} L ${pts[0].x} ${baseLineY} Z`
      : '';

    const yTicks = [0, 0.33, 0.66, 1].map((t) => ({
      y: Math.round(padT + t * plotH),
      label: Math.round(maxY - t * spanY).toLocaleString('en-IN'),
    }));

    const targetLabels = compact ? 5 : 6;
    const step = Math.max(1, Math.floor((pts.length - 1) / Math.max(1, targetLabels - 1)));
    const xIndices = new Set<number>([0, pts.length - 1]);
    for (let i = step; i < pts.length - 1; i += step) xIndices.add(i);
    const xLabels = Array.from(xIndices)
      .sort((a, b) => a - b)
      .slice(0, targetLabels + 1)
      .map((i) => ({ idx: i, xPct: ((pts[i].x - padL) / Math.max(1, plotW)) * 100, label: pts[i].label }));

    return { width, height, padL, padR, padT, padB, baseLineY, linePath, areaPath, pts, yTicks, xLabels };
  }, [dataPoints, compact]);

  const activePoint = hoverIdx !== null ? chart.pts[hoverIdx] : chart.pts[chart.pts.length - 1];
  const isUp =
    dataPoints.length >= 2 ? dataPoints[dataPoints.length - 1].value >= dataPoints[0].value : true;
  const strokeColor = isUp ? accentColor : '#DC2626';

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!chart.pts.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * chart.width;
    let bestIdx = 0;
    let bestDist = Infinity;
    chart.pts.forEach((p, idx) => {
      const dist = Math.abs(p.x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    setHoverIdx(bestIdx);
  };

  return (
    <div className="w-full min-w-0">
      {/* Range Selector + Hover Value Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="text-[10px] sm:text-xs font-mono text-editorialText-secondary flex items-center space-x-2 min-w-0">
          {activePoint ? (
            <>
              <span className="font-bold text-editorialText-primary">
                {activePoint.value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="text-gray-400">•</span>
              <span className="truncate">{activePoint.fullDate}</span>
            </>
          ) : (
            <span className="text-gray-400">Loading live NSE series...</span>
          )}
        </div>

        {onRangeChange && (
          <div className="inline-flex items-center bg-softBg border border-editorialBorder rounded-lg p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => onRangeChange(r.key)}
                disabled={loading}
                className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded transition ${
                  range === r.key
                    ? 'bg-emerald-brand text-white shadow-xs'
                    : 'text-gray-600 hover:text-emerald-brand'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Responsive Interactive SVG Chart */}
      <div className={`relative w-full ${compact ? 'h-32 sm:h-36' : 'h-56 sm:h-64'}`}>
        {!chart.pts.length ? (
          <div className="w-full h-full rounded-xl bg-softBg animate-pulse flex items-center justify-center text-xs text-gray-400">
            Fetching live NSE NIFTY Realty chart...
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${chart.width} ${chart.height}`}
            preserveAspectRatio="none"
            className="w-full h-full overflow-visible touch-pan-y cursor-crosshair select-none"
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id={`liveChartGrad-${compact ? 'c' : 'f'}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.26" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {chart.yTicks.map((t, idx) => (
              <g key={idx}>
                <line
                  x1={chart.padL}
                  y1={t.y}
                  x2={chart.width - chart.padR}
                  y2={t.y}
                  stroke={idx === chart.yTicks.length - 1 ? '#E5E7EB' : '#F3F4F6'}
                  strokeDasharray={idx === chart.yTicks.length - 1 ? undefined : '3 3'}
                />
                <text
                  x={chart.padL - 6}
                  y={t.y + 3}
                  fontSize={compact ? '8.5' : '10'}
                  fill="#6B7280"
                  textAnchor="end"
                  fontFamily="monospace"
                >
                  {t.label}
                </text>
              </g>
            ))}

            <path d={chart.areaPath} fill={`url(#liveChartGrad-${compact ? 'c' : 'f'})`} />
            <path
              d={chart.linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth={compact ? '2.25' : '2.75'}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {activePoint && (
              <g>
                <line
                  x1={activePoint.x}
                  y1={chart.padT}
                  x2={activePoint.x}
                  y2={chart.baseLineY}
                  stroke={strokeColor}
                  strokeDasharray="3 3"
                  strokeOpacity="0.45"
                />
                <circle cx={activePoint.x} cy={activePoint.y} r={compact ? 4.5 : 5.5} fill={strokeColor} />
                <circle cx={activePoint.x} cy={activePoint.y} r={compact ? 2 : 2.5} fill="#FFFFFF" />
              </g>
            )}
          </svg>
        )}
      </div>

      {/* Responsive X-Axis Labels */}
      {chart.xLabels.length > 0 && (
        <div className="flex justify-between pl-9 sm:pl-12 pr-2 pt-1 text-[9px] sm:text-[10px] text-gray-500 font-mono">
          {chart.xLabels.map((xl) => (
            <span key={xl.idx} className="truncate">
              {xl.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
