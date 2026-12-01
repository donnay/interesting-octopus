import React from 'react';
import { EyeOff, Plus, RotateCcw, Trash2 } from 'lucide-react';

export default function AdminStarsTab({
  starSubTab,
  setStarSubTab,
  starRows,
  dossierRows,
  filteredStars,
  filteredDossiers,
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
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStarSubTab('stars')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
              starSubTab === 'stars'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-[#111726] text-slate-300 border border-slate-800'
            }`}
          >
            3D Star Systems ({starRows.length})
          </button>
          <button
            type="button"
            onClick={() => setStarSubTab('dossiers')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
              starSubTab === 'dossiers'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-[#111726] text-slate-300 border border-slate-800'
            }`}
          >
            Planetary Dossiers ({dossierRows.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleResetDomain(starSubTab)}
            className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 text-xs font-mono inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Canon</span>
          </button>
          <button
            type="button"
            onClick={() =>
              openEditor(
                starSubTab,
                starSubTab === 'stars' ? 'Star System' : 'Planetary Dossier',
                null,
                true
              )
            }
            className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{starSubTab === 'stars' ? 'Add Star System' : 'Add Dossier'}</span>
          </button>
        </div>
      </div>

      {starSubTab === 'stars' ? (
        <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto max-h-[620px]">
            <table className="w-full text-left border-collapse font-mono text-xs">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-slate-800 bg-[#111726] text-slate-400 uppercase text-[11px]">
                  <th className="py-3 px-4">Star System</th>
                  <th className="py-3 px-4">Sector</th>
                  <th className="py-3 px-4">Coords (X, Y, Z ly)</th>
                  <th className="py-3 px-4">Spectral</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredStars.map((row) => (
                  <tr key={row.id} className="hover:bg-[#111726]/60 transition">
                    <td className="py-2.5 px-4 font-bold text-white">
                      {row.item.name}
                      <span className="block text-[10px] text-slate-400 font-normal">
                        {row.item.notes || row.item.counterpart}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-cyan-300">{row.item.quadrant}</td>
                    <td className="py-2.5 px-4 text-slate-300">
                      ({row.item.x}, {row.item.y}, {row.item.z})
                    </td>
                    <td className="py-2.5 px-4 text-slate-300">{row.item.spectralClass}</td>
                    <td className="py-2.5 px-4">
                      <StatusPill status={row.status} />
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => openEditor('stars', 'Star System', row.item, false)}
                          className="text-amber-300 hover:text-amber-200 font-bold"
                        >
                          Edit
                        </button>
                        {row.hasOverride && row.isCanon && (
                          <button
                            type="button"
                            onClick={() => handleRevertCatalogRow('stars', row)}
                            className="text-cyan-400 hover:text-cyan-300"
                          >
                            Revert
                          </button>
                        )}
                        {row.isHidden ? (
                          <button
                            type="button"
                            onClick={() => handleRestoreCatalogRow('stars', row)}
                            className="text-emerald-400 hover:text-emerald-300"
                          >
                            Restore
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleHideCatalogRow('stars', row)}
                            className="text-slate-500 hover:text-rose-400"
                          >
                            {row.isCanon ? <EyeOff className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <table className="w-full text-left border-collapse font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#111726] text-slate-400 uppercase text-[11px]">
                <th className="py-3 px-4">Planet / World</th>
                <th className="py-3 px-4">System</th>
                <th className="py-3 px-4">Species &amp; Gravity</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredDossiers.map((row) => (
                <tr key={row.id} className="hover:bg-[#111726]/60 transition">
                  <td className="py-2.5 px-4 font-bold text-white">
                    {row.item.planet}
                    <span className="block text-[10px] text-slate-400 font-normal">
                      {row.item.summary}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-cyan-300">{row.item.system}</td>
                  <td className="py-2.5 px-4 text-slate-300">
                    {row.item.species} • {row.item.gravityG} G
                  </td>
                  <td className="py-2.5 px-4">
                    <StatusPill status={row.status} />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => openEditor('dossiers', 'Planetary Dossier', row.item, false)}
                        className="text-amber-300 hover:text-amber-200 font-bold"
                      >
                        Edit
                      </button>
                      {row.hasOverride && row.isCanon && (
                        <button
                          type="button"
                          onClick={() => handleRevertCatalogRow('dossiers', row)}
                          className="text-cyan-400 hover:text-cyan-300"
                        >
                          Revert
                        </button>
                      )}
                      {row.isHidden ? (
                        <button
                          type="button"
                          onClick={() => handleRestoreCatalogRow('dossiers', row)}
                          className="text-emerald-400 hover:text-emerald-300"
                        >
                          Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleHideCatalogRow('dossiers', row)}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          {row.isCanon ? <EyeOff className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
