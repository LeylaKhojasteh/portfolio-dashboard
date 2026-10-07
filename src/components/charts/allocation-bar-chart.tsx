"use client";

import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { useEffect, useRef, useState } from "react";
import type { AllocationSlice, Currency } from "@/types";
import { CHART_TOKENS } from "@/lib/chart-theme";
import { formatNumber } from "@/lib/format";
import { AllocationSliceTooltip } from "@/components/charts/chart-tooltip";
import { usePrefersReducedMotion } from "@/lib/reduced-motion";

interface AllocationBarChartProps {
  data: AllocationSlice[];
  currency: Currency;
}

/**
 * Horizontal bars ranked by weight, one muted hue per asset class.
 *
 * The Recharts 3.x tooltip engine does not resolve hover on this chart
 * (`layout="vertical"` + category Y axis), so the tooltip is fully custom
 * and independent of Recharts `<Tooltip>`:
 * a transparent overlay covers exactly the plot area (same margins as the
 * chart) and maps the pointer to a category band. No Recharts internals
 * are involved — the overlay is plain React + DOM geometry, so it behaves
 * identically in headless and headed browsers.
 */
export function AllocationBarChart({ data, currency }: AllocationBarChartProps) {
  const maxPercentage = Math.max(...data.map((slice) => slice.percentage));
  const reducedMotion = usePrefersReducedMotion();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const clearTimer = useRef<number | null>(null);

  // Stale hover must not survive a data refresh, currency switch or unmount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActiveIndex(null);
    setTooltipPos(null);
    return () => {
      if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
    };
  }, [data, currency]);

  // Scrolling under a pinned tooltip would detach it from its row.
  useEffect(() => {
    const clear = () => {
      setActiveIndex(null);
      setTooltipPos(null);
    };
    window.addEventListener("scroll", clear, true);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("scroll", clear, true);
      window.removeEventListener("blur", clear);
    };
  }, []);

  if (data.length === 0) return null;

  const plotTop = 8;
  const plotBottom = 8;

  const trackPointer = (clientX: number, clientY: number, overlay: HTMLElement) => {
    const rect = overlay.getBoundingClientRect();
    const relX = clientX - rect.left;
    const relY = clientY - rect.top;
    // Outside the plot (Y-axis gutter, right margin, above/below) → no tooltip.
    if (relX < 0 || relX >= rect.width || relY < 0 || relY >= rect.height) {
      setActiveIndex(null);
      setTooltipPos(null);
      return;
    }
    const bandHeight = rect.height / data.length;
    const index = Math.min(data.length - 1, Math.max(0, Math.floor(relY / bandHeight)));
    setActiveIndex(index);
    setTooltipPos({ x: clientX, y: clientY });
  };

  const clear = () => {
    setActiveIndex(null);
    setTooltipPos(null);
  };

  const active = activeIndex !== null && tooltipPos ? { index: activeIndex, pos: tooltipPos } : null;
  const tooltipWidth = 212;
  // Anchor the tooltip to the LEFT of the pointer (clamped inside the plot) so
  // it never covers the right-aligned percentage labels. Those labels must stay
  // visible at all times.
  const tooltipLeft = active ? Math.max(6, active.pos.x - tooltipWidth - 12) : 0;

  return (
    <div dir="ltr" className="relative h-[290px] w-full overflow-hidden" data-bar-chart="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: plotTop, right: 54, bottom: plotBottom, left: 0 }}
          barCategoryGap="32%"
        >
          <XAxis type="number" hide domain={[0, maxPercentage * 1.2]} />
          <YAxis
            type="category"
            dataKey="label"
            width={62}
            interval={0}
            tickLine={false}
            axisLine={false}
            tick={{ fill: CHART_TOKENS.axisStrong, fontSize: 11, fontWeight: 700 }}
            tickFormatter={(value: string) => (value.length > 9 ? `${value.slice(0, 8)}…` : value)}
          />
          <Bar
            dataKey="percentage"
            barSize={14}
            radius={[5, 5, 5, 5]}
            isAnimationActive={!reducedMotion}
            animationDuration={650}
            background={{ fill: CHART_TOKENS.track, radius: 5 }}
          >
            {data.map((slice) => (
              <Cell key={slice.assetId} fill={slice.color} />
            ))}
            <LabelList
              dataKey="percentage"
              position="right"
              offset={14}
              fill={CHART_TOKENS.axisStrong}
              fontSize={13}
              fontWeight={700}
              formatter={(value) => `${formatNumber(Number(value ?? 0), { digits: 1 })}%`}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {/* Transparent hover overlay over exactly the plot area. The container
          is fixed dir="ltr", so left = Y-axis width and right = right margin. */}
      <div
        aria-hidden
        className="absolute cursor-default"
        style={{ top: plotTop, bottom: plotBottom, left: 62, right: 54 }}
        onMouseMove={(event) => trackPointer(event.clientX, event.clientY, event.currentTarget)}
        onMouseLeave={clear}
        onTouchStart={(event) => {
          // Touch has no hover-out: the tap tooltip lingers briefly, like the stack bar.
          const touch = event.touches[0];
          if (!touch) return;
          trackPointer(touch.clientX, touch.clientY, event.currentTarget);
          if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
          clearTimer.current = window.setTimeout(clear, 2400);
        }}
        onTouchEnd={() => {
          // Intentionally no immediate clear — the linger timer handles it.
        }}
      />

      {active ? (
        <div
          className="pointer-events-none fixed z-50 min-w-[212px]"
          style={{
            left: tooltipLeft,
            top: active.pos.y - 8,
            transform: "translateY(-50%)",
          }}
        >
          <AllocationSliceTooltip slice={data[active.index]} currency={currency} />
        </div>
      ) : null}
    </div>
  );
}
