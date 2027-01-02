"use client";

import { useRef, useState } from "react";

type Kind = "products" | "categories";

type PreviewRow = { line: number; slug: string; name: string; action: string; errors: string[] };
type AppliedRow = { line: number; slug: string; ok: boolean; error?: string };

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field); field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    header.forEach((h, i) => { obj[h] = (r[i] ?? "").trim(); });
    return obj;
  });
}

export function CsvTools({ kind }: { kind: Kind }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ rows: PreviewRow[]; summary: any } | null>(null);
  const [pendingRows, setPendingRows] = useState<Record<string, string>[] | null>(null);
  const [result, setResult] = useState<{ applied: AppliedRow[]; summary: any } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const endpoint = kind === "products" ? "/api/admin/products" : "/api/admin/categories";
  const exportUrl = `${endpoint}/export`;
  const importUrl = `${endpoint}/import`;

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true); setError(null); setNotice(null); setPreview(null); setResult(null);
    try {
      const text = await file.text();
      const rows = parseCsv(text);
      if (rows.length === 0) throw new Error("No data rows found in the CSV file.");
      setPendingRows(rows);
      const res = await fetch(importUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun: true, rows }),
      });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not validate the file.");
      setPreview({ rows: data.rows ?? [], summary: data.summary ?? null });
    } catch (err: any) {
      setError(err?.message || "Import failed.");
      setPendingRows(null);
    } finally {
      setBusy(false);
    }
  }

  async function applyImport() {
    if (!pendingRows) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(importUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun: false, rows: pendingRows }),
      });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Import failed.");
      setResult({ applied: data.applied ?? [], summary: data.summary ?? null });
      setPreview(null);
      setPendingRows(null);
    } catch (err: any) {
      setError(err?.message || "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setPreview(null); setPendingRows(null); setResult(null); setError(null); setNotice(null);
  }

  return (
    <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0A0A0A]">Import / export {kind}</h2>
          <p className="mt-1 text-sm text-stone-600">
            Export downloads a CSV. Import validates first (dry run), then upserts by slug — nothing is deleted.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={exportUrl}
            className="inline-flex h-10 items-center rounded-xl border border-[#d8d0c2] bg-white px-4 text-sm font-medium text-stone-700 hover:bg-[#FAF7F2]"
          >
            Export CSV
          </a>
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-10 items-center rounded-xl bg-[#0A0A0A] px-4 text-sm font-medium text-white disabled:opacity-60"
          >
            {busy ? "Working..." : "Import CSV"}
          </button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => void onFile(e)} />
        </div>
      </div>

      {error ? <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p> : null}

      {preview ? (
        <div className="mt-4 rounded-xl border border-[#ece7de] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-[#0A0A0A]">
              Preview: {preview.summary?.creates ?? 0} new, {preview.summary?.updates ?? 0} updates, {preview.summary?.skipped ?? 0} skipped
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={reset} className="h-9 rounded-lg border border-[#d8d0c2] px-3 text-xs font-medium text-stone-700">Cancel</button>
              <button
                type="button"
                disabled={busy || (preview.summary?.skipped ?? 0) === preview.rows.length}
                onClick={() => void applyImport()}
                className="h-9 rounded-lg bg-[#0A0A0A] px-3 text-xs font-medium text-white disabled:opacity-60"
              >
                {busy ? "Importing..." : "Apply import"}
              </button>
            </div>
          </div>
          <div className="mt-3 max-h-72 overflow-auto rounded-lg border border-[#efe9df]">
            <table className="min-w-full text-xs">
              <thead className="sticky top-0 bg-[#FAF7F2] text-left uppercase tracking-wider text-stone-500">
                <tr><th className="px-3 py-2">Line</th><th className="px-3 py-2">Slug</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Action</th><th className="px-3 py-2">Issues</th></tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, 200).map((r) => (
                  <tr key={r.line} className="border-t border-[#f1ece4]">
                    <td className="px-3 py-1.5 text-stone-500">{r.line}</td>
                    <td className="px-3 py-1.5 font-mono">{r.slug}</td>
                    <td className="px-3 py-1.5">{r.name}</td>
                    <td className={`px-3 py-1.5 font-medium ${r.action === "create" ? "text-emerald-700" : r.action === "update" ? "text-sky-700" : "text-red-700"}`}>{r.action}</td>
                    <td className="px-3 py-1.5 text-red-600">{r.errors.join("; ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.rows.length > 200 ? <p className="px-3 py-2 text-xs text-stone-500">Showing first 200 of {preview.rows.length} rows.</p> : null}
          </div>
        </div>
      ) : null}

      {result ? (
        <div className="mt-4 rounded-xl border border-[#ece7de] p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-[#0A0A0A]">
              Import finished: {result.summary?.succeeded ?? 0} succeeded, {result.summary?.failed ?? 0} failed.
            </p>
            <button type="button" onClick={reset} className="h-9 rounded-lg border border-[#d8d0c2] px-3 text-xs font-medium text-stone-700">Dismiss</button>
          </div>
          {result.applied.some((r) => !r.ok) ? (
            <ul className="mt-3 max-h-48 space-y-1 overflow-auto text-xs text-red-700">
              {result.applied.filter((r) => !r.ok).map((r) => (
                <li key={r.line}>Line {r.line} ({r.slug}): {r.error}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
