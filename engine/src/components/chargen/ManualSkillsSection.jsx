import React from 'react';
import { BookOpen, Search } from 'lucide-react';

export default function ManualSkillsSection({
  sheetSkillsCount,
  skillCategories,
  activeSkillCategory,
  setActiveSkillCategory,
  skillSearch,
  setSkillSearch,
  onlyEnteredSkills,
  setOnlyEnteredSkills,
  filteredSkills,
  handleSkillChange
}) {
  return (
    <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
          <BookOpen className="w-4 h-4" />
          <span>5. Character Sheet Skills ({sheetSkillsCount} Canonical Skills)</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={skillSearch}
              onChange={(e) => setSkillSearch(e.target.value)}
              placeholder="Search skills..."
              aria-label="Search skills"
              className="pl-8 pr-3 py-1.5 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-xs font-mono text-white focus:outline-none"
            />
          </div>

          <label className="flex items-center space-x-1.5 text-xs font-mono text-slate-300 cursor-pointer px-2.5 py-1.5 bg-[#0a0d14] border border-slate-700 rounded-lg">
            <input
              type="checkbox"
              checked={onlyEnteredSkills}
              onChange={(e) => setOnlyEnteredSkills(e.target.checked)}
              className="accent-cyan-400"
            />
            <span>Entered / Encultured Only</span>
          </label>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {skillCategories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveSkillCategory(cat)}
            className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold transition cursor-pointer ${
              activeSkillCategory === cat
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-[#0a0d14] text-slate-400 border border-slate-800 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Skills Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
        {filteredSkills.map((sk) => (
          <div
            key={sk.id}
            className={`p-2.5 rounded-xl border flex flex-col gap-2 ${
              sk.isEncultured
                ? 'bg-cyan-950/20 border-cyan-500/40'
                : 'bg-[#0a0d14] border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-mono font-bold text-slate-200 truncate" title={sk.name}>
                  {sk.baseName}
                </div>
                <div className="text-[10px] font-mono text-slate-500">{sk.category}</div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label className="flex items-center space-x-1 text-[10px] font-mono text-cyan-300 cursor-pointer" title="Mark as Encultured Skill">
                  <input
                    type="checkbox"
                    checked={Boolean(sk.isEncultured)}
                    onChange={(e) => handleSkillChange(sk.id, 'isEncultured', e.target.checked)}
                    className="accent-cyan-400"
                  />
                  <span>Enc</span>
                </label>

                <input
                  type="number"
                  min="0"
                  max="200"
                  aria-label={`${sk.baseName} aptitude`}
                  value={sk.aptitude}
                  onChange={(e) => handleSkillChange(sk.id, 'aptitude', e.target.value)}
                  placeholder="—"
                  className="w-16 px-2 py-1 bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded text-xs font-mono font-bold text-white text-center focus:outline-none"
                />
              </div>
            </div>

            {sk.hasSubSpecialties && (
              <input
                type="text"
                value={sk.subSpecialty || ''}
                onChange={(e) => handleSkillChange(sk.id, 'subSpecialty', e.target.value)}
                placeholder="Sub-specialty (optional)..."
                className="w-full px-2 py-1 bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded text-[11px] font-mono text-slate-300 focus:outline-none"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
