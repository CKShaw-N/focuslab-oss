import { Badge, Button } from "@/components/ui";
import type {
  SchulteModeResult,
  SchulteSessionState,
  SchulteTrainingAnalysis,
} from "@/modules/schulte-grid";

export interface SchulteGridResultSummary {
  readonly accuracy: number;
  readonly averageClickMs: number;
  readonly slowestClickMs: number;
  readonly analysis: SchulteTrainingAnalysis;
  readonly modeResult: SchulteModeResult;
}

export interface SchulteGridResultsProps {
  readonly onSave: () => void;
  readonly result: SchulteGridResultSummary;
  readonly saved: boolean;
  readonly saving: boolean;
  readonly session: SchulteSessionState;
}

function formatMilliseconds(value: number): string {
  return `${(value / 1000).toFixed(1)} 秒`;
}

function fatigueTrendLabel(trend: SchulteTrainingAnalysis["fatigueTrend"]): string {
  if (trend === "faster") return "后半段更快";
  if (trend === "slower") return "后半段更慢";
  return "节奏稳定";
}

export function SchulteGridResults({
  onSave,
  result,
  saved,
  saving,
  session,
}: SchulteGridResultsProps) {
  return (
    <section className="schulte-results" aria-labelledby="schulte-results-title">
      <div>
        <Badge tone="success">训练完成</Badge>
        <h2 id="schulte-results-title">本次结果</h2>
        <p>
          {result.modeResult.headline}：{result.modeResult.summary}
        </p>
      </div>
      <dl>
        <div>
          <dt>总用时</dt>
          <dd>{formatMilliseconds(session.elapsedBeforeRunMs)}</dd>
        </div>
        <div>
          <dt>正确率</dt>
          <dd>{result.accuracy}%</dd>
        </div>
        <div>
          <dt>平均点击</dt>
          <dd>{formatMilliseconds(result.averageClickMs)}</dd>
        </div>
        <div>
          <dt>最慢点击</dt>
          <dd>{formatMilliseconds(result.slowestClickMs)}</dd>
        </div>
      </dl>
      <section className="schulte-analysis" aria-labelledby="schulte-analysis-title">
        <h3 id="schulte-analysis-title">训练节奏分析</h3>
        <div className="schulte-analysis__metrics">
          <p>
            前半段平均 <strong>{formatMilliseconds(result.analysis.firstHalfAverageMs)}</strong>
          </p>
          <p>
            后半段平均 <strong>{formatMilliseconds(result.analysis.secondHalfAverageMs)}</strong>
          </p>
          <p>
            节奏变化
            <strong>
              {fatigueTrendLabel(result.analysis.fatigueTrend)}（
              {result.analysis.fatigueChangePercent > 0 ? "+" : ""}
              {result.analysis.fatigueChangePercent}%）
            </strong>
          </p>
          <p>
            中断次数 <strong>{result.analysis.interruptionCount}</strong>
          </p>
        </div>
        <p>
          错误位置：
          {result.analysis.errorPositions.length === 0
            ? "本次没有错误位置"
            : result.analysis.errorPositions
                .map((position) => `${position.targetLabel}（${position.errors} 次）`)
                .join("、")}
        </p>
        <p className="schulte-analysis__disclaimer">
          本分析仅描述本次训练中的点击节奏和操作情况，不构成医学或健康诊断。
        </p>
      </section>
      <Button disabled={saved} isLoading={saving} onClick={onSave}>
        {saved ? "训练已保存" : "保存本次训练"}
      </Button>
    </section>
  );
}
