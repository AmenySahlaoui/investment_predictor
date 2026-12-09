import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { NextResponse } from "next/server";

const REPORT_FIELDS = [
  "version",
  "total_samples",
  "train_samples",
  "test_samples",
  "test_accuracy",
  "majority_class_baseline",
  "balanced_accuracy",
  "precision",
  "recall",
  "f1_score",
  "macro_f1",
  "score_mae",
  "data_source",
  "target_horizon_trading_days",
  "target_definition",
  "test_start_date",
  "test_end_date",
  "trained_at",
  "validation_method",
  "untrained_features",
] as const;

export async function GET() {
  try {
    const reportPath = resolve(process.cwd(), "..", "models", "myfinance_metadata.json");
    const report = JSON.parse(await readFile(reportPath, "utf-8")) as Record<string, unknown>;
    const result = Object.fromEntries(
      REPORT_FIELDS.filter((field) => field in report).map((field) => [field, report[field]])
    );
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const isMissingReport =
      error instanceof Error && "code" in error && error.code === "ENOENT";
    if (isMissingReport) {
      return NextResponse.json({ error: "Model evaluation report is unavailable." }, { status: 404 });
    }
    console.error("Could not load MyFinance evaluation report:", error);
    return NextResponse.json({ error: "Could not load model evaluation report." }, { status: 500 });
  }
}
