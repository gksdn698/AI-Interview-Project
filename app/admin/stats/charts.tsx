"use client";

// 관리자 통계용 SVG 차트 (외부 차트 라이브러리 없이).
// - 막대: 한 계열, 최대 24px 두께, 위쪽만 4px 둥글게, 마우스·키보드로 값 확인
// - 선: 계열 2개까지, 2px 선, 범례 + 끝 값 라벨, 세로 안내선과 툴팁
// 색은 상위 요소의 CSS 변수(--series-1, --series-2)를 씁니다. 라이트·다크 값은 admin-stats.tsx에서 정합니다.

import { useState } from "react";
import { niceTicks, shortDay } from "@/lib/admin-stats";

const WIDTH = 640;
const HEIGHT = 220;
const PAD = { top: 12, right: 32, bottom: 26, left: 36 };
const PLOT_W = WIDTH - PAD.left - PAD.right;
const PLOT_H = HEIGHT - PAD.top - PAD.bottom;

type Point = { day: string; value: number };

function yScale(max: number) {
  return (value: number) => PAD.top + PLOT_H - (max === 0 ? 0 : (value / max) * PLOT_H);
}

/** 날짜가 많으면 라벨을 건너뛰어 7개 안팎만 보여 줍니다. */
function labelEvery(count: number) {
  return Math.max(1, Math.ceil(count / 7));
}

function Axes({ days, ticks, y, band }: { days: string[]; ticks: number[]; y: (v: number) => number; band: number }) {
  const every = labelEvery(days.length);
  return (
    <g className="text-[11px]" fill="var(--text-secondary)">
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--grid)" strokeWidth={1} />
          <text x={PAD.left - 6} y={y(tick)} textAnchor="end" dominantBaseline="middle">
            {tick.toLocaleString("ko-KR")}
          </text>
        </g>
      ))}
      {days.map((day, index) =>
        index % every === 0 || index === days.length - 1 ? (
          <text key={day} x={PAD.left + band * index + band / 2} y={HEIGHT - 8} textAnchor="middle">
            {shortDay(day)}
          </text>
        ) : null,
      )}
    </g>
  );
}

function Tooltip({ leftPercent, children }: { leftPercent: number; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs leading-5 text-white shadow-lg dark:bg-zinc-700"
      style={{ left: `${Math.min(88, Math.max(12, leftPercent))}%` }}
    >
      {children}
    </div>
  );
}

/** 위쪽 두 모서리만 둥근 막대 (아래는 기준선에 붙음). */
function barPath(x: number, top: number, width: number, bottom: number) {
  const r = Math.min(4, width / 2, bottom - top);
  if (bottom - top <= 0) return "";
  return `M${x},${bottom} V${top + r} Q${x},${top} ${x + r},${top} H${x + width - r} Q${x + width},${top} ${x + width},${top + r} V${bottom} Z`;
}

export function BarChart({ data, name, unit = "" }: { data: Point[]; name: string; unit?: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(max);
  const y = yScale(ticks.at(-1) ?? 1);
  const band = PLOT_W / Math.max(1, data.length);
  const barWidth = Math.max(2, Math.min(24, band - 2));
  const point = active === null ? null : data[active];

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" role="img" aria-label={`${name} 일별 막대 그래프`}>
        <Axes days={data.map((d) => d.day)} ticks={ticks} y={y} band={band} />
        {data.map((d, index) => {
          const x = PAD.left + band * index + (band - barWidth) / 2;
          return (
            <path
              key={d.day}
              d={barPath(x, y(d.value), barWidth, y(0))}
              fill="var(--series-1)"
              opacity={active === null || active === index ? 1 : 0.45}
            />
          );
        })}
        {data.map((d, index) => (
          <rect
            key={`hit-${d.day}`}
            x={PAD.left + band * index}
            y={PAD.top}
            width={band}
            height={PLOT_H}
            fill="transparent"
            tabIndex={0}
            aria-label={`${d.day} ${name} ${d.value}${unit}`}
            onMouseEnter={() => setActive(index)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(index)}
            onBlur={() => setActive(null)}
            className="outline-none"
          />
        ))}
      </svg>
      {point && active !== null && (
        <Tooltip leftPercent={((PAD.left + band * active + band / 2) / WIDTH) * 100}>
          <div className="text-slate-300">{point.day}</div>
          <div className="font-semibold">
            {name} {point.value.toLocaleString("ko-KR")}
            {unit}
          </div>
        </Tooltip>
      )}
    </div>
  );
}

type Series = { name: string; color: string; values: number[] };

export function LineChart({ days, series }: { days: string[]; series: Series[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  const ticks = niceTicks(max);
  const y = yScale(ticks.at(-1) ?? 1);
  const band = PLOT_W / Math.max(1, days.length);
  const x = (index: number) => PAD.left + band * index + band / 2;

  // 끝 값 라벨이 겹치지 않게 최소 14px 띄웁니다.
  const ends = series
    .map((s) => ({ name: s.name, color: s.color, value: s.values.at(-1) ?? 0, y: y(s.values.at(-1) ?? 0) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) {
    if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  }

  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-4 text-xs text-[var(--text-secondary)]">
        {series.map((s) => (
          <li key={s.name} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-0.5 w-4 rounded" style={{ background: s.color }} />
            {s.name}
          </li>
        ))}
      </ul>
      <div className="relative">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" role="img" aria-label={`${series.map((s) => s.name).join(", ")} 일별 선 그래프`}>
          <Axes days={days} ticks={ticks} y={y} band={band} />
          {active !== null && (
            <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + PLOT_H} stroke="var(--text-secondary)" strokeWidth={1} strokeDasharray="3 3" />
          )}
          {series.map((s) => (
            <polyline
              key={s.name}
              points={s.values.map((value, index) => `${x(index)},${y(value)}`).join(" ")}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {active !== null &&
            series.map((s) => (
              <circle key={s.name} cx={x(active)} cy={y(s.values[active] ?? 0)} r={4} fill={s.color} stroke="var(--surface)" strokeWidth={2} />
            ))}
          {active === null &&
            ends.map((end) => (
              <text key={end.name} x={WIDTH - PAD.right + 4} y={end.y} dominantBaseline="middle" className="text-[11px] font-semibold" fill="var(--text-primary)">
                {end.value}
              </text>
            ))}
          {days.map((day, index) => (
            <rect
              key={day}
              x={PAD.left + band * index}
              y={PAD.top}
              width={band}
              height={PLOT_H}
              fill="transparent"
              tabIndex={0}
              aria-label={`${day} ${series.map((s) => `${s.name} ${s.values[index] ?? 0}`).join(", ")}`}
              onMouseEnter={() => setActive(index)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
              className="outline-none"
            />
          ))}
        </svg>
        {active !== null && (
          <Tooltip leftPercent={(x(active) / WIDTH) * 100}>
            <div className="text-slate-300">{days[active]}</div>
            {series.map((s) => (
              <div key={s.name} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
                {s.name} <span className="font-semibold">{(s.values[active] ?? 0).toLocaleString("ko-KR")}</span>
              </div>
            ))}
          </Tooltip>
        )}
      </div>
    </div>
  );
}
