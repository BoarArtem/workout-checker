interface DepthMeterProps {
  label: string;
  scaleStart: string;
  scaleEnd: string;
  angle: number | null;
  topRef: number;
  bottomRef: number;
  inBottom: boolean;
}

export function DepthMeter({
  label,
  scaleStart,
  scaleEnd,
  angle,
  topRef,
  bottomRef,
  inBottom,
}: DepthMeterProps) {
  const percent =
    angle !== null
      ? Math.max(0, Math.min(100, ((topRef - angle) / (topRef - bottomRef)) * 100))
      : 0;

  return (
    <div className="border-t border-hairline pt-5">
      <div className="mb-2.5 flex items-baseline justify-between text-sm">
        <span className="text-stone">{label}</span>
        <span className="font-semibold text-ink tabular-nums">
          {angle !== null ? `${Math.round(angle)}°` : "—"}
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-sand">
        <div
          className={[
            "h-full rounded-full transition-[width,background-color] duration-150",
            inBottom ? "bg-terracotta" : "bg-forest",
          ].join(" ")}
          style={{ width: `${percent.toFixed(0)}%` }}
        />
      </div>

      <div className="mt-2 flex justify-between text-xs text-stone">
        <span>{scaleStart}</span>
        <span>{scaleEnd}</span>
      </div>
    </div>
  );
}
