import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";
import demandTemplateUrl from "../../templates/industry-skill-demand.csv?url";

type Snapshot = {
  id: string;
  sourceName: string;
  reportingPeriodStart: string;
  reportingPeriodEnd: string;
  importedAt: string;
  stale: boolean;
  skills: { skill: string; demandWeight: number }[];
};

export default function InstitutionLabourIntel() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [demandFile, setDemandFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadSnapshot = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ snapshot: Snapshot | null }>(
        "/institution-labour",
      );
      setSnapshot(result.snapshot);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not load labour demand.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  async function importDemand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!demandFile) {
      setError("Choose a skill-demand CSV file first.");
      return;
    }
    if (demandFile.size > 1_000_000) {
      setError("CSV files must be 1 MB or smaller.");
      return;
    }
    setImporting(true);
    setError("");
    setNotice("");
    try {
      await apiRequest("/institution-labour/import", {
        method: "POST",
        headers: { "Content-Type": "text/csv" },
        body: await demandFile.text(),
      });
      setDemandFile(null);
      setNotice("Institution skill-demand snapshot imported.");
      await loadSnapshot();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not import demand.");
    } finally {
      setImporting(false);
    }
  }

  const maxWeight = snapshot?.skills.reduce(
    (maximum, entry) => Math.max(maximum, entry.demandWeight),
    0,
  ) ?? 0;

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-xl font-bold text-[#4ADE80]">Labour Market Intelligence</h2>
        <p className="mt-1 text-sm text-gray-500">Institution-owned, user-imported skill-demand snapshots.</p>
      </header>

      {(error || notice) && (
        <p role={error ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${error ? "border-red-500/30 bg-red-500/10 text-red-300" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"}`}>
          {error || notice}
        </p>
      )}

      <form onSubmit={(event) => void importDemand(event)} className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
        <h3 className="font-semibold text-white">Import latest demand snapshot</h3>
        <p className="mt-1 text-xs text-gray-500">Use the CSV template. Data is private to this Institution account.</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex-1 text-xs text-gray-400">
            CSV file (maximum 1 MB)
            <input type="file" accept=".csv,text/csv" onChange={(event) => setDemandFile(event.target.files?.[0] ?? null)} className="mt-1.5 block w-full text-xs text-gray-400" />
          </label>
          <a href={demandTemplateUrl} download className="rounded-xl border border-white/10 px-3 py-2 text-xs text-gray-300">Download template</a>
          <button disabled={importing} className="rounded-xl bg-[#4ADE80] px-4 py-2 text-sm font-bold text-gray-950 disabled:opacity-50">{importing ? "Importing..." : "Import snapshot"}</button>
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-gray-400">Loading demand snapshot...</p>
      ) : snapshot ? (
        <section className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-white">Imported skill demand</h3>
              <p className="mt-1 text-xs text-gray-500">{snapshot.sourceName} · {snapshot.reportingPeriodStart.slice(0, 10)} to {snapshot.reportingPeriodEnd.slice(0, 10)}</p>
            </div>
            {snapshot.stale && <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-xs text-amber-200">Older than 12 months</span>}
          </div>
          {snapshot.skills.length === 0 ? (
            <p className="text-sm text-gray-400">This snapshot contains no skill demand values.</p>
          ) : (
            <div className="space-y-3">
              {snapshot.skills.map((entry, index) => (
                <div key={entry.skill} className="flex items-center gap-3">
                  <span className="w-5 text-right font-mono text-xs text-gray-600">{index + 1}</span>
                  <div className="flex-1">
                    <div className="mb-1 flex justify-between"><span className="text-xs text-gray-200">{entry.skill}</span><span className="font-mono text-xs text-[#4ADE80]">{entry.demandWeight.toLocaleString()}</span></div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.05]"><div className="h-full rounded-full bg-gradient-to-r from-[#4ADE80] to-[#22D3EE]" style={{ width: `${maxWeight > 0 ? (entry.demandWeight / maxWeight) * 100 : 0}%` }} /></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
          No institution skill-demand snapshot has been imported yet.
        </p>
      )}
    </div>
  );
}
