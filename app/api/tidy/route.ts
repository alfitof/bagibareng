import { AiError, checkAppToken, tidyReceipt } from "@/lib/server/ai";
import type { OcrLine } from "@/lib/ocr";

// two AI passes can take a while on a long receipt (Vercel reads this)
export const maxDuration = 60;

/**
 * POST { lines: OcrLine[] } → NDJSON stream:
 *   {"stage":"tidy"} · {"stage":"verify"} · {"result":TidyResult} | {"error":string,"status":number}
 */
export async function POST(req: Request) {
  try {
    checkAppToken(req);
  } catch (e) {
    const err = e as AiError;
    return Response.json({ error: err.message }, { status: err.status });
  }

  const body = (await req.json().catch(() => null)) as {
    lines?: OcrLine[];
  } | null;
  const lines = (Array.isArray(body?.lines) ? body.lines : [])
    .slice(0, 400)
    .map((l) => ({
      t: String(l?.t ?? "").slice(0, 160),
      n: (Array.isArray(l?.n) ? l.n : [])
        .map(Number)
        .filter(Number.isFinite)
        .slice(0, 6),
    }))
    .filter((l) => l.t);
  if (!lines.length)
    return Response.json(
      { error: "No receipt text to work with" },
      { status: 400 },
    );

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) =>
        controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      try {
        const result = await tidyReceipt(lines, (stage) => send({ stage }));
        send({ result });
      } catch (e) {
        const err = e instanceof AiError ? e : new AiError(String(e));
        console.log(`[tidy] failed: ${err.message}`);
        send({ error: err.message, status: err.status });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
