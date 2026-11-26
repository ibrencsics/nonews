import { bisector } from 'd3-array';
import { scaleLinear } from 'd3-scale';
import { area as d3Area, line as d3Line } from 'd3-shape';
import { useMemo, useState, type PointerEvent } from 'react';

import { seriesColor } from '../../lib/viz/palette';
import { useElementWidth } from '../../lib/viz/useElementWidth';

export interface TimePoint {
  x: number;
  y: number;
  /** Marks the point (hollow marker) and is shown in the hover readout, e.g. "provisional". */
  note?: string;
}

export interface TimeSeriesChartProps {
  points: TimePoint[];
  label: string;
  xFormat?: (x: number) => string;
  yFormat?: (y: number) => string;
  /** Full-precision formatter for the hover readout; defaults to `yFormat`. */
  yReadout?: (y: number) => string;
  yLabel?: string;
  /** Start the y axis at zero instead of fitting the data range. */
  zeroBased?: boolean;
  height?: number;
  color?: string;
}

const MARGIN = { top: 16, right: 20, bottom: 32, left: 64 };
const byX = bisector<TimePoint, number>((p) => p.x).center;

export default function TimeSeriesChart({
  points,
  label,
  xFormat = String,
  yFormat = String,
  yReadout = yFormat,
  yLabel,
  zeroBased = false,
  height = 340,
  color = seriesColor(0),
}: TimeSeriesChartProps) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerHeight = Math.max(0, height - MARGIN.top - MARGIN.bottom);

  const { sx, sy, xTicks, yTicks, linePath, areaPath } = useMemo(() => {
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const xLo = Math.min(...xs);
    const xHi = Math.max(...xs);
    const yLo = zeroBased ? 0 : Math.min(...ys);
    const yHi = Math.max(...ys);

    const scaleX = scaleLinear()
      .domain(xLo === xHi ? [xLo - 1, xHi + 1] : [xLo, xHi])
      .range([0, innerWidth]);
    const pad = yLo === yHi ? Math.abs(yLo) * 0.05 || 1 : 0;
    const scaleY = scaleLinear()
      .domain([yLo - pad, yHi + pad])
      .range([innerHeight, 0])
      .nice();

    // Integer ticks only: years are discrete.
    const ticksX = scaleX
      .ticks(Math.max(2, Math.round(innerWidth / 70)))
      .filter((t) => Number.isInteger(t));

    return {
      sx: scaleX,
      sy: scaleY,
      xTicks: ticksX,
      yTicks: scaleY.ticks(Math.max(2, Math.round(innerHeight / 45))),
      linePath:
        d3Line<TimePoint>()
          .x((p) => scaleX(p.x))
          .y((p) => scaleY(p.y))(points) ?? '',
      areaPath:
        d3Area<TimePoint>()
          .x((p) => scaleX(p.x))
          .y0(innerHeight)
          .y1((p) => scaleY(p.y))(points) ?? '',
    };
  }, [points, zeroBased, innerWidth, innerHeight]);

  const onPointerMove = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = byX(points, sx.invert(event.clientX - box.left));
    setHover(index >= 0 && index < points.length ? index : null);
  };

  const hovered = hover !== null ? points[hover] : undefined;
  const showMarkers = points.length <= 40;

  return (
    <div ref={ref} className="chart">
      {width > 0 && points.length > 0 && (
        <svg width={width} height={height} role="img" aria-label={label}>
          <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            <g className="chart-grid">
              {yTicks.map((t) => (
                <line key={t} x1={0} x2={innerWidth} y1={sy(t)} y2={sy(t)} />
              ))}
            </g>

            <path d={areaPath} fill={color} fillOpacity={0.12} />
            <path
              d={linePath}
              fill="none"
              stroke={color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {points.map((p, i) =>
              showMarkers || p.note || i === hover ? (
                <circle
                  key={p.x}
                  cx={sx(p.x)}
                  cy={sy(p.y)}
                  r={i === hover ? 4.5 : 3}
                  fill={p.note ? 'var(--bg)' : color}
                  stroke={color}
                  strokeWidth={1.5}
                />
              ) : null,
            )}

            <g className="chart-axis">
              <line x1={0} x2={innerWidth} y1={innerHeight} y2={innerHeight} />
              {xTicks.map((t) => (
                <text key={t} x={sx(t)} y={innerHeight + 18} textAnchor="middle">
                  {xFormat(t)}
                </text>
              ))}
              {yTicks.map((t) => (
                <text key={t} x={-8} y={sy(t)} textAnchor="end" dominantBaseline="middle">
                  {yFormat(t)}
                </text>
              ))}
            </g>

            {yLabel && (
              <text
                className="chart-label"
                transform={`translate(${-MARGIN.left + 12},${innerHeight / 2}) rotate(-90)`}
                textAnchor="middle"
              >
                {yLabel}
              </text>
            )}

            {hovered && (
              <line
                className="chart-crosshair"
                x1={sx(hovered.x)}
                x2={sx(hovered.x)}
                y1={0}
                y2={innerHeight}
              />
            )}

            <rect
              width={innerWidth}
              height={innerHeight}
              fill="transparent"
              onPointerMove={onPointerMove}
              onPointerLeave={() => setHover(null)}
            />
          </g>
        </svg>
      )}

      {hovered && (
        <div
          className="chart-tooltip"
          style={{
            left: MARGIN.left + sx(hovered.x),
            top: MARGIN.top + sy(hovered.y),
            transform: `translate(${sx(hovered.x) > innerWidth / 2 ? 'calc(-100% - 12px)' : '12px'}, -50%)`,
          }}
        >
          <strong>{xFormat(hovered.x)}</strong>
          <span>{yReadout(hovered.y)}</span>
          {hovered.note && <em>{hovered.note}</em>}
        </div>
      )}
    </div>
  );
}
