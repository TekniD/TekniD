"use client";

import { useEffect, type ReactNode } from "react";
import { mapsLink, type GpsFix } from "@/lib/geo";
import { installSummary } from "@/lib/install";
import { calloutSummary } from "@/lib/tarana";
import type { PendingSync } from "@/lib/types";
import { buttonClass } from "./ui";

const STATUS_TEXT: Record<string, string> = {
  pending: "Waiting to send",
  syncing: "Sending",
  error: "Failed to send",
  done: "Invoiced",
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <span className="shrink-0 text-slate-500 dark:text-slate-400">{label}</span>
      <span className="min-w-0 break-words text-right text-slate-900 dark:text-slate-100">{children}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-slate-200 pt-3 dark:border-slate-800">
      <h3 className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      {children}
    </section>
  );
}

const when = (local: string) => local.replace("T", " ").slice(0, 16);
const rand = (n: number) => `R ${n.toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const gpsTime = (f: GpsFix) =>
  new Date(f.at).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg", dateStyle: "short", timeStyle: "short" });

/** Read-only view of a submitted job card, opened from the Submitted tab. */
export function SubmittedDetails({ entry, onClose }: { entry: PendingSync; onClose: () => void }) {
  const { job, progress } = entry;
  const t = job.jobType === "tarana" ? job.tarana : undefined;
  const callout = t ? calloutSummary(t) : [];
  const readings = t && job.install ? installSummary(job.taranaWork ?? "fault", job.install) : [];
  const photos = job.photos ?? [];
  const hasSignatureImage = job.signature?.startsWith("data:image/");
  // Cards sent before details were kept on the phone had their photos removed after upload.
  const photosRemoved = entry.status === "done" && photos.length === 0 && progress.uploaded.length > (job.signature ? 1 : 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Job card for ${job.clientName}`}
        className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-slate-900 dark:text-slate-100">{job.clientName}</h2>
            <p className="text-sm text-slate-500">
              {STATUS_TEXT[entry.status] ?? entry.status}
              {progress.invoiceNumber ? ` · Invoice ${progress.invoiceNumber}` : ""}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-medium text-blue-700 dark:text-blue-300">
            Close
          </button>
        </div>

        <div className="space-y-3">
          {entry.error ? <p className="break-words text-sm text-red-600 dark:text-red-400">{entry.error}</p> : null}

          <div>
            <Row label="Job type">{t ? `Tarana ${job.taranaWork === "install" ? "install" : "call-out"}` : "Normal"}</Row>
            <Row label="Time in">{when(job.timeIn)}</Row>
            <Row label="Time out">{when(job.timeOut)}</Row>
            <Row label="Hours">
              {job.hours.toFixed(2)}
              {job.afterHours ? " (after-hours)" : ""}
            </Row>
            {job.travelDistance > 0 ? <Row label="Travel">{job.travelDistance} km</Row> : null}
            {entry.submittedAt ? <Row label="Submitted">{new Date(entry.submittedAt).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg", dateStyle: "short", timeStyle: "short" })}</Row> : null}
          </div>

          {job.items.length ? (
            <Section title="Items">
              {job.items.map((i, n) => (
                <Row key={n} label={`${i.quantity} × ${i.product_key}`}>
                  {rand(i.quantity * i.cost)}
                </Row>
              ))}
            </Section>
          ) : null}

          {callout.length ? (
            <Section title="Call-out">
              <p className="whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">{callout.join("\n")}</p>
            </Section>
          ) : null}

          {readings.length ? (
            <Section title="Checklist">
              <p className="whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">{readings.join("\n")}</p>
            </Section>
          ) : null}

          {job.notes ? (
            <Section title="Notes">
              <p className="whitespace-pre-line break-words text-sm text-slate-700 dark:text-slate-300">{job.notes}</p>
            </Section>
          ) : null}

          {job.gps?.arrive || job.gps?.save ? (
            <Section title="Location">
              {(
                [
                  ["Arrived", job.gps.arrive],
                  ["Saved", job.gps.save],
                ] as [string, GpsFix | undefined][]
              ).map(([label, f]) =>
                f ? (
                  <Row key={label} label={label}>
                    <a href={mapsLink(f)} target="_blank" rel="noreferrer" className="text-blue-700 underline dark:text-blue-300">
                      {gpsTime(f)} (±{f.acc} m)
                    </a>
                  </Row>
                ) : null,
              )}
            </Section>
          ) : null}

          {photos.length ? (
            <Section title={`Photos (${photos.length})`}>
              <div className="grid grid-cols-2 gap-2">
                {photos.map((src, i) => (
                  <figure key={i}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={job.photoLabels?.[i] || `Photo ${i + 1}`} className="aspect-square w-full rounded-lg object-cover" />
                    <figcaption className="mt-0.5 truncate text-xs text-slate-500">{job.photoLabels?.[i] || `Photo ${i + 1}`}</figcaption>
                  </figure>
                ))}
              </div>
            </Section>
          ) : photosRemoved ? (
            <Section title="Photos">
              <p className="text-sm text-slate-500">Sent to Invoice Ninja. This card was submitted before photos were kept on the phone.</p>
            </Section>
          ) : null}

          {hasSignatureImage ? (
            <Section title="Signature">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={job.signature} alt="Client signature" className="max-h-40 rounded-lg bg-white" />
            </Section>
          ) : job.signature === "uploaded" ? (
            <Section title="Signature">
              <p className="text-sm text-slate-500">Sent to Invoice Ninja.</p>
            </Section>
          ) : null}

          <button type="button" onClick={onClose} className={`${buttonClass} w-full bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-slate-100`}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
