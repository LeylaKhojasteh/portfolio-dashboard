"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { AllocationSlice, Currency } from "@/types";
import { CHART_TOKENS } from "@/lib/chart-theme";
import { formatNumber, formatUsd } from "@/lib/format";
import { useTranslate } from "@/components/layout/locale-provider";
import { AllocationTooltip } from "@/components/charts/chart-tooltip";
import { usePrefersReducedMotion } from "@/lib/reduced-motion";

interface AllocationDonutChartProps {
  data: AllocationSlice[];
  currency: Currency;
  /** Latest USD→Toman rate for the centre total; null renders "—". */
  rate: number | null;
}

/** Donut with a centred total. The centre label is always visible. */
export function AllocationDonutChart({ data, currency, rate }: AllocationDonutChartProps) {
  const t = useTranslate();
  const reducedMotion = usePrefersReducedMotion();

  const totalUsd = data.reduce((total, slice) => total + slice.value, 0);
  // Inside the circle only the number is shown; Toman's unit stays in the legend
  // and KPI cards, never inside the donut.
  const centreValue =
    currency === "USD"
      ? formatUsd(totalUsd)
      : rate !== null && Number.isFinite(rate) && rate > 0
        ? formatNumber(totalUsd * rate, { digits: 0 })
        : "—";

  return (
    <div className="relative mx-auto h-[180px] w-full max-w-[280px] overflow-hidden">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          <Tooltip content={<AllocationTooltip currency={currency} />} />
          <Pie
            data={data}
            dataKey="percentage"
            nameKey="label"
            innerRadius="58%"
            outerRadius="97%"
            paddingAngle={1.5}
            stroke={CHART_TOKENS.tooltipSurface}
            strokeWidth={1}
            isAnimationActive={!reducedMotion}
            animationDuration={750}
          >
            {data.map((slice) => (
              <Cell key={slice.assetId} fill={slice.color} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
        <span className="numeric text-[13px] leading-none font-semibold tracking-tight text-ink">
          {centreValue}
        </span>
        <span className="mt-1 text-[9.5px] text-ink-muted">
          {t("donut.classes", { count: data.length })}
        </span>
      </div>
    </div>
  );
}
