import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

function jsonResponse(body: object, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
    },
  });
}

function finiteNumber(value: unknown): number | null {
  const parsed = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

export async function GET(request: NextRequest): Promise<Response> {
  const ticker = request.nextUrl.searchParams.get("ticker")?.trim().toUpperCase() ?? "";
  if (!/^[A-Z0-9][A-Z0-9.-]{0,14}$/.test(ticker)) {
    return jsonResponse({ error: "A valid stock ticker is required." }, 400);
  }

  const apiKey = process.env.FMP_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse(
      { code: "missing_api_key", error: "FMP_API_KEY is not configured on the server." },
      503,
    );
  }

  const url = new URL("https://financialmodelingprep.com/stable/quote");
  url.searchParams.set("symbol", ticker);
  url.searchParams.set("apikey", apiKey);

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return jsonResponse({ error: "Could not reach Financial Modeling Prep." }, 502);
  }

  if (upstream.status === 429) {
    return jsonResponse({ error: "Financial Modeling Prep rate limit reached." }, 429);
  }
  if (!upstream.ok) {
    return jsonResponse(
      { error: "Financial Modeling Prep rejected the quote request; check API access and plan." },
      502,
    );
  }

  let payload: unknown;
  try {
    payload = await upstream.json();
  } catch {
    return jsonResponse({ error: "Financial Modeling Prep returned invalid JSON." }, 502);
  }

  if (!Array.isArray(payload) || payload.length === 0 || typeof payload[0] !== "object" || payload[0] === null) {
    return jsonResponse({ error: `No quote was returned for ${ticker}.` }, 404);
  }

  const quote = payload[0] as Record<string, unknown>;
  const price = finiteNumber(quote.price);
  const changePercent = finiteNumber(quote.changePercentage ?? quote.changesPercentage);
  if (price === null || price <= 0 || changePercent === null) {
    return jsonResponse({ error: "Financial Modeling Prep returned an incomplete quote." }, 502);
  }

  const sourceTimestamp = finiteNumber(quote.timestamp);
  const sourceTimestampMs = sourceTimestamp === null
    ? null
    : sourceTimestamp > 10_000_000_000
      ? sourceTimestamp
      : sourceTimestamp * 1000;

  return jsonResponse({
    ticker,
    price,
    changePercent,
    sourceTimestamp: sourceTimestampMs === null ? null : new Date(sourceTimestampMs).toISOString(),
    receivedAt: new Date().toISOString(),
  });
}
