import React from 'react';
import { Download, Upload } from 'lucide-react';

export default function AdminExportImportTab({
  EXPORTABLE_DOMAINS,
  exportDomain,
  setExportDomain,
  exportCatalogScope,
  setExportCatalogScope,
  handleGenerateExportPreview,
  exportPreviewText,
  importTargetDomain,
  setImportTargetDomain,
  importMode,
  setImportMode,
  handleImportFileUpload,
  importJsonText,
  setImportJsonText,
  importParseError,
  importPreview,
  confirmReplaceDomain,
  setConfirmReplaceDomain,
  importing,
  handleExecuteImport
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" data-testid="admin-io-workbench">
      {/* EXPORT PANEL */}
      <section className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
        <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
          <Download className="w-4 h-4" />
          <span>Data Export (.json)</span>
        </div>
        <h2 className="text-xl font-bold font-['Orbitron'] text-white">
          EXPORT COLLECTIONS &amp; CATALOGS
        </h2>
        <p className="text-xs font-mono text-slate-400">
          Download structured `.json` backups for any individual collection/catalog or a single Full-Site Admin Bundle.
        </p>

        <div className="space-y-3">
          <div>
            <label htmlFor="admin-export-domain" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
              Dataset / Scope to Export
            </label>
            <select
              id="admin-export-domain"
              value={exportDomain}
              onChange={(e) => setExportDomain(e.target.value)}
              className="w-full px-3 py-2 bg-[#070a12] border border-slate-700 rounded-xl text-xs font-mono text-white"
            >
              {EXPORTABLE_DOMAINS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="admin-export-catalog-mode" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
              Catalog Export Mode
            </label>
            <select
              id="admin-export-catalog-mode"
              value={exportCatalogScope}
              onChange={(e) => setExportCatalogScope(e.target.value)}
              className="w-full px-3 py-2 bg-[#070a12] border border-slate-700 rounded-xl text-xs font-mono text-white"
            >
              <option value="merged">Full Merged Catalog (Canon + Admin Overrides)</option>
              <option value="overrides_only">Admin Overrides &amp; Custom Additions Only</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => handleGenerateExportPreview(true)}
              className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>DOWNLOAD .JSON EXPORT</span>
            </button>
            <button
              type="button"
              onClick={() => handleGenerateExportPreview(false)}
              className="px-4 py-2.5 rounded-xl bg-[#111726] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono cursor-pointer"
            >
              Preview JSON
            </button>
          </div>

          {exportPreviewText && (
            <textarea
              readOnly
              aria-label="Export JSON Preview"
              rows={11}
              value={exportPreviewText}
              className="w-full p-3 bg-[#050811] border border-slate-800 rounded-xl text-[11px] font-mono text-cyan-200"
            />
          )}
        </div>
      </section>

      {/* IMPORT PANEL */}
      <section className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
        <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs uppercase tracking-wider">
          <Upload className="w-4 h-4" />
          <span>Data Import (.json) + Dry-Run Diff</span>
        </div>
        <h2 className="text-xl font-bold font-['Orbitron'] text-white">
          IMPORT &amp; VALIDATE .JSON DATA
        </h2>
        <p className="text-xs font-mono text-slate-400">
          Upload a `.json` bundle or paste a JSON array/object. Inspect the automatic Dry-Run Diff Preview before committing changes.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="admin-import-domain" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
              Target Domain (for raw arrays)
            </label>
            <select
              id="admin-import-domain"
              value={importTargetDomain}
              onChange={(e) => setImportTargetDomain(e.target.value)}
              className="w-full px-3 py-2 bg-[#070a12] border border-slate-700 rounded-xl text-xs font-mono text-white"
            >
              {EXPORTABLE_DOMAINS.filter((d) => d.id !== 'all').map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="admin-import-mode" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
              Conflict Resolution Mode
            </label>
            <select
              id="admin-import-mode"
              value={importMode}
              onChange={(e) => setImportMode(e.target.value)}
              className="w-full px-3 py-2 bg-[#070a12] border border-slate-700 rounded-xl text-xs font-mono text-white"
            >
              <option value="merge">Merge / Upsert by ID (Recommended)</option>
              <option value="skip_existing">Skip Existing IDs (Insert New Only)</option>
              <option value="replace">Replace Domain (Remove Unlisted Records)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="admin-import-file" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
            Upload `.json` File
          </label>
          <input
            id="admin-import-file"
            type="file"
            accept=".json,application/json"
            onChange={handleImportFileUpload}
            className="w-full text-xs font-mono text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-cyan-300 hover:file:bg-slate-700"
          />
        </div>

        <div>
          <label htmlFor="admin-import-textarea" className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
            Or Paste `.json` Payload
          </label>
          <textarea
            id="admin-import-textarea"
            rows={7}
            placeholder='{"domain":"stars","items":[{"name":"New Eden","quadrant":"C27-2","x":4.2,"y":1.1,"z":-2.5}]}'
            value={importJsonText}
            onChange={(e) => setImportJsonText(e.target.value)}
            className="w-full p-3 bg-[#050811] border border-slate-700 focus:border-emerald-400 rounded-xl text-xs font-mono text-emerald-200 focus:outline-none"
          />
        </div>

        {importParseError && (
          <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/50 text-xs font-mono text-rose-300">
            JSON Parse Error: {importParseError}
          </div>
        )}

        {importPreview && (
          <div
            data-testid="admin-import-dryrun"
            className="p-4 rounded-xl bg-[#111726] border border-slate-700 space-y-2.5 text-xs font-mono"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-white uppercase">Dry-Run Diff Summary</span>
              <span className={importPreview.valid ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                {importPreview.valid ? 'VALIDATED' : 'ERRORS FOUND'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="p-2 rounded bg-[#070a12] border border-slate-800">
                <span className="block text-[10px] text-slate-400">CREATE</span>
                <span className="text-emerald-400 font-bold text-sm">+{importPreview.totalCreates}</span>
              </div>
              <div className="p-2 rounded bg-[#070a12] border border-slate-800">
                <span className="block text-[10px] text-slate-400">UPDATE</span>
                <span className="text-amber-300 font-bold text-sm">{importPreview.totalUpdates}</span>
              </div>
              <div className="p-2 rounded bg-[#070a12] border border-slate-800">
                <span className="block text-[10px] text-slate-400">SKIP</span>
                <span className="text-slate-300 font-bold text-sm">{importPreview.totalSkips}</span>
              </div>
              <div className="p-2 rounded bg-[#070a12] border border-slate-800">
                <span className="block text-[10px] text-slate-400">REMOVE</span>
                <span className="text-rose-400 font-bold text-sm">{importPreview.totalRemovals}</span>
              </div>
            </div>

            {importPreview.domainSummaries.map((ds) => (
              <div key={ds.domain} className="text-[11px] text-slate-300">
                <strong className="text-cyan-300">{ds.label}:</strong> {ds.incomingCount} incoming (+{ds.toCreate} new, {ds.toUpdate} update
                {ds.toSkip ? `, ${ds.toSkip} skip` : ''}
                {ds.toRemove ? `, -${ds.toRemove} remove` : ''})
              </div>
            ))}

            {importPreview.validationErrors.length > 0 && (
              <div className="text-[11px] text-rose-300 space-y-0.5 pt-1">
                {importPreview.validationErrors.slice(0, 5).map((errMsg, idx) => (
                  <div key={idx}>• {errMsg}</div>
                ))}
              </div>
            )}

            {importMode === 'replace' && (
              <label className="flex items-start gap-2 pt-2 text-[11px] text-amber-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmReplaceDomain}
                  onChange={(e) => setConfirmReplaceDomain(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I confirm replacing the target domain and removing/hiding {importPreview.totalRemovals} unlisted record(s).
                </span>
              </label>
            )}

            <div className="pt-1">
              <button
                type="button"
                disabled={
                  !importPreview.valid ||
                  importing ||
                  (importMode === 'replace' && !confirmReplaceDomain)
                }
                onClick={handleExecuteImport}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs font-mono cursor-pointer disabled:opacity-50"
              >
                {importing ? 'IMPORTING DATA...' : 'EXECUTE JSON IMPORT'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
