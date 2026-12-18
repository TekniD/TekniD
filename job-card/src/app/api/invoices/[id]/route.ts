import type { NextRequest } from "next/server";
import { InvoiceNinjaError, getInvoiceDetails } from "@/lib/server/invoiceNinja";
import { ID_RE, errorMessage, json, optionsNotAllowed, rejectCrossOrigin } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** GET /api/invoices/{id} -> line items, total and attached images. Read-only. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const { id } = await params;
  if (!ID_RE.test(id)) return json({ error: "Invoice id is invalid" }, 400);
  try {
    return json({ data: await getInvoiceDetails(id) });
  } catch (err) {
    const missing = err instanceof InvoiceNinjaError && err.status === 404;
    return json({ error: missing ? "Invoice not found in Invoice Ninja" : errorMessage(err) }, missing ? 404 : 502);
  }
}

export const OPTIONS = optionsNotAllowed;
