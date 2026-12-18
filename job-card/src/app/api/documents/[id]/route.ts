import { NextResponse, type NextRequest } from "next/server";
import { InvoiceNinjaError, downloadImage } from "@/lib/server/invoiceNinja";
import { ID_RE, errorMessage, json, optionsNotAllowed, rejectCrossOrigin } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** GET /api/documents/{id} -> one photo or signature from Invoice Ninja. Images only. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const { id } = await params;
  if (!ID_RE.test(id)) return json({ error: "Document id is invalid" }, 400);
  try {
    const { bytes, type } = await downloadImage(id);
    return new NextResponse(bytes, { headers: { "Content-Type": type, "Cache-Control": "private, max-age=3600" } });
  } catch (err) {
    const status = err instanceof InvoiceNinjaError && (err.status === 404 || err.status === 415) ? err.status : 502;
    return json({ error: errorMessage(err) }, status);
  }
}

export const OPTIONS = optionsNotAllowed;
