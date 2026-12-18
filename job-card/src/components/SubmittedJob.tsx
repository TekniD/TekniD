"use client";

import { useEffect, useState, type ReactNode } from "react";
import { durationLabel } from "@/lib/calc";
import { mapsLink, type GpsFix } from "@/lib/geo";
import { installSummary } from "@/lib/install";
import { api } from "@/lib/sync";
import { calloutSummary } from "@/lib/tarana";
import type { InvoiceDetails, PendingSync } from "@/lib/types";
import { Card, buttonClass } from "./ui";

const INVOICE_STATUS: Record<string, string> = {
  "1": "Draft",
  "2": "Sent",
  "3": "Partly paid",
  "4": "Paid",
  "5": "Cancelled",
  "6": "Reversed",
};

const UNIT = process.env.NEXT_PUBLIC_DISTANCE_UNIT || "km";
const when = (local: string) => local.replace("T", " ").slice(0, 16);
const money = (n: number) => n.toFixed(2);

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <dt className="shrink-0 text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="min-w-0 break-words text-right text-slate-900 dark:text-slate-100">{children}</dd>
    </div>
  );
}

function Gps({ label, fix }: { label: string; fix?: GpsFix }) {
  if (!fix) return null;
  return (
    <Row label={label}>
      <a className="text-blue-700 underline dark:text-blue-300" href={mapsLink(fix)} target="_blank" rel="noreferrer">
        Open map
      </a>{" "}
      (±{fix.acc} m)
    </Row>
  );
}

/**
 * Read-only view of a submitted job card. The details come from the copy on the
 * phone, so they open offline. Prices, photos and signature come from the invoice.
 */
export function SubmittedJob({ entry, onBack }: { entry: PendingSync; onBack: () => void }) {
  const { job, progress } = entry;
  const [invoice, setInvoice] = useState<InvoiceDetails | null>(null);
  const [problem, setProblem] = useState("");
  const [zoomed, setZoomed] = useState<{ src: string; name: string } | null>(null);
  const invoiceId = progress.invoiceId;
  const sent = entry.status === "done";

  useEffect(() => {
    if (!invoiceId) return;
    let gone = false;
    api<{ data: InvoiceDetails }>(`/api/invoices/${encodeURIComponent(invoiceId)}`)
      .then((r) => !gone && setInvoice(r.data))
      .catch((err) => {
        if (gone) return;
        setProblem(
          navigator.onLine
            ? `Couldn't load the invoice: ${err instanceof Error ? err.message : String(err)}`
            : "You're offline. Prices, photos and the signature load when you're back online.",
        );
      });
    return () => {
      gone = true;
    };
    // Reload once sending finishes, so late photos show up.
  }, [invoiceId, sent]);

  // Until a card is fully sent its images are still on the phone.
  const images = sent
    ? (invoice?.documents ?? []).map((d) => ({ src: `/api/documents/${encodeURIComponent(d.id)}`, name: d.name }))
    : [
        ...(job.signature ? [{ src: job.signature, name: "Signature" }] : []),
        ...job.photos.map((src, i) => ({ src, name: job.photoLabels?.[i] || `Photo ${i + 1}` })),
      ];
  const callout = job.tarana ? calloutSummary(job.tarana) : [];
  const readings = job.install ? installSummary(job.taranaWork ?? "fault", job.install) : [];

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className={`${buttonClass} bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-slate-100`}
      >
        ‹ Back to submitted
      </button>

      <Card title={job.clientName}>
        <dl className="space-y-2">
          <Row label="Invoice">
            {progress.invoiceNumber ?? "Not created yet"}
            {invoice ? ` · ${invoice.deleted ? "Deleted" : (INVOICE_STATUS[invoice.statusId] ?? "Unknown status")}` : ""}
          </Row>
          <Row label="Job type">{job.jobType === "tarana" ? "Tarana" : "Normal"}</Row>
          <Row label="Time in">{when(job.timeIn)}</Row>
          <Row label="Time out">{when(job.timeOut)}</Row>
          <Row label="Time on site">
            {durationLabel(job.hours)}
            {job.afterHours ? " (after hours)" : ""}
          </Row>
          <Row label="Travel">{job.travelDistance ? `${job.travelDistance} ${UNIT}` : "None"}</Row>
          <Gps label="GPS on arrival" fix={job.gps?.arrive} />
          <Gps label="GPS when saved" fix={job.gps?.save} />
        </dl>
        {entry.error ? <p className="break-words text-sm text-red-600 dark:text-red-400">{entry.error}</p> : null}
        {problem ? <p className="text-sm text-amber-700 dark:text-amber-300">{problem}</p> : null}
      </Card>

      {callout.length || readings.length ? (
        <Card title="Call-out details">
          <p className="whitespace-pre-line break-words text-sm text-slate-700 dark:text-slate-300">
            {[callout.join("\n"), readings.join("\n")].filter(Boolean).join("\n\n")}
          </p>
        </Card>
      ) : null}

      <Card title={invoice ? "Invoice lines" : "Items"}>
        {invoice ? (
          <>
            <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
              {invoice.lines.map((l, i) => (
                <li key={i} className="flex justify-between gap-4">
                  <span className="min-w-0 break-words">
                    {l.product_key}
                    <span className="block text-xs text-slate-500">
                      {l.quantity} × {money(l.cost)}
                    </span>
                  </span>
                  <span className="tabular-nums">{money(l.total)}</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-between border-t border-slate-200 pt-3 font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
              <span>Total</span>
              <span className="tabular-nums">{money(invoice.amount)}</span>
            </div>
          </>
        ) : job.items.length ? (
          <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
            {job.items.map((item, i) => (
              <li key={i}>
                {item.quantity} × {item.product_key}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">No items added.</p>
        )}
      </Card>

      {job.notes ? (
        <Card title="Notes">
          <p className="whitespace-pre-line break-words text-sm text-slate-700 dark:text-slate-300">{job.notes}</p>
        </Card>
      ) : null}

      <Card title="Photos and signature">
        {images.length ? (
          <div className="grid grid-cols-2 gap-3">
            {images.map((img) => (
              <button key={img.src} type="button" className="text-left" onClick={() => setZoomed(img)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.src} alt={img.name} loading="lazy" className="h-32 w-full rounded-xl bg-white object-contain ring-1 ring-slate-200 dark:ring-slate-700" />
                <span className="mt-1 block truncate text-xs text-slate-500">{img.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            {sent && !invoice ? (problem ? "Not available right now." : "Loading…") : "None attached."}
          </p>
        )}
      </Card>

      {zoomed ? (
        <button
          type="button"
          aria-label={`Close ${zoomed.name}`}
          onClick={() => setZoomed(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoomed.src} alt={zoomed.name} className="max-h-full max-w-full bg-white object-contain" />
        </button>
      ) : null}
    </div>
  );
}
