import React from 'react';
import { EyeOff, Plus, RotateCcw, Trash2 } from 'lucide-react';

export default function AdminReferenceTab({
  referenceSubTab,
  setReferenceSubTab,
  CATALOG_DOMAIN_META,
  filteredReference,
  handleResetDomain,
  openEditor,
  handleRevertCatalogRow,
  handleRestoreCatalogRow,
  handleHideCatalogRow,
  StatusPill
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0f19] border border-slate-800 rounded-xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {['life_events', 'weapons', 'armors', 'doctrines'].map((dom) => (
            <button
              key={dom}
              type="button"
              onClick={() => setReferenceSubTab(dom)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
                referenceSubTab === dom
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-[#111726] text-slate-300 border border-slate-800'
              }`}
            >
              {CATALOG_DOMAIN_META[dom].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleResetDomain(referenceSubTab)}
            className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 text-xs font-mono inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Canon</span>
          </button>
          <button
            type="button"
            onClick={() =>
              openEditor(
                referenceSubTab,
                CATALOG_DOMAIN_META[referenceSubTab].shortLabel,
                null,
                true
              )
            }
            className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add {CATALOG_DOMAIN_META[referenceSubTab].shortLabel}</span>
          </button>
        </div>
      </div>

      <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <table className="w-full text-left border-collapse font-mono text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-[#111726] text-slate-400 uppercase text-[11px]">
              <th className="py-3 px-4">Record</th>
              <th className="py-3 px-4">Key Parameters</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filteredReference.map((row) => {
              const it = row.item;
              const title = it.name || it.title || it.label || row.id;
              const desc =
                it.description ||
                it.summary ||
                (it.wepMod !== undefined
                  ? `Type: ${it.type} • Dif ${it.wepDif} • Mod ${it.wepMod} • AP ${it.apCost}`
                  : it.soak !== undefined
                    ? `Soak: ${it.soak} DP • Covers ${(it.covers || []).length} segments`
                    : '');
              return (
                <tr key={row.id} className="hover:bg-[#111726]/60 transition">
                  <td className="py-2.5 px-4 font-bold text-white">
                    {title}
                    <span className="block text-[10px] text-slate-500 font-normal">ID: {row.id}</span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-300 max-w-md truncate">{desc}</td>
                  <td className="py-2.5 px-4">
                    <StatusPill status={row.status} />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          openEditor(
                            referenceSubTab,
                            CATALOG_DOMAIN_META[referenceSubTab].shortLabel,
                            it,
                            false
                          )
                        }
                        className="text-amber-300 hover:text-amber-200 font-bold"
                      >
                        Edit
                      </button>
                      {row.hasOverride && row.isCanon && (
                        <button
                          type="button"
                          onClick={() => handleRevertCatalogRow(referenceSubTab, row)}
                          className="text-cyan-400 hover:text-cyan-300"
                        >
                          Revert
                        </button>
                      )}
                      {row.isHidden ? (
                        <button
                          type="button"
                          onClick={() => handleRestoreCatalogRow(referenceSubTab, row)}
                          className="text-emerald-400 hover:text-emerald-300"
                        >
                          Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleHideCatalogRow(referenceSubTab, row)}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          {row.isCanon ? <EyeOff className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
