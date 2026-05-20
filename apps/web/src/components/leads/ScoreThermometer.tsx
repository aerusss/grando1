import type { LeadClassification } from '@autocrm/shared';
import { getClassificationColor, getClassificationLabel } from '@autocrm/shared';

interface ScoreThermometerProps {
  score: number;
  classification?: LeadClassification | null;
}

export function ScoreThermometer({ score, classification }: ScoreThermometerProps) {
  const color = classification ? getClassificationColor(classification) : '#94a3b8';
  const pct = Math.min(100, Math.max(0, score));

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="font-medium tabular-nums">{score}</span>
        {classification && (
          <span style={{ color }}>{getClassificationLabel(classification)}</span>
        )}
      </div>
      <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}
