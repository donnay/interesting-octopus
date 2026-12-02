// Reddit-safe Markdown formatters for Genesis RPG Character Sheets & Combat Logs.
// Escapes pipe characters inside table cells so tables render cleanly on Old & New Reddit.

function escapeCell(raw) {
  return String(raw ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n+/g, ' ')
    .trim();
}

function stripMarkdownSnippet(raw, maxLen = 220) {
  if (!raw) return '';
  const cleaned = String(raw)
    .replace(/^#+\s+.*$/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Formats a Genesis RPG character into a compact, Reddit-ready Markdown statblock
 * linking back to the canonical /share/<id> URL.
 */
export function formatCharacterRedditMarkdown(character = {}, shareUrl = '') {
  const name = escapeCell(character?.name || 'Genesis Operative');
  const species = escapeCell(character?.raceName || character?.raceKey || 'Human');
  const occupation = escapeCell(
    character?.vitals?.occupationName || character?.occupation || 'Operative'
  );
  const aiTag =
    character?.controlMode === 'aiPC'
      ? ` · aiPC (${escapeCell(character?.aiDoctrine || 'balanced')})`
      : '';

  const lines = [];
  lines.push(`### **${name}** — ${species} ${occupation} *(Genesis RPG${aiTag})*`);

  const vitalsParts = [];
  if (character?.sex) vitalsParts.push(`**Sex:** ${escapeCell(character.sex)}`);
  if (character?.vitals?.age != null && character.vitals.age !== '') {
    vitalsParts.push(`**Age:** ${escapeCell(character.vitals.age)} yrs`);
  }
  if (character?.vitals?.height != null && character.vitals.height !== '') {
    vitalsParts.push(`**Height:** ${escapeCell(character.vitals.height)}m`);
  }
  if (character?.vitals?.mass != null && character.vitals.mass !== '') {
    vitalsParts.push(`**Mass:** ${escapeCell(character.vitals.mass)}kg`);
  }
  const wealth = character?.vitals?.wealth ?? character?.vitals?.credits;
  if (wealth != null && wealth !== '') {
    vitalsParts.push(`**Wealth:** ${Number(wealth).toLocaleString()} Đ`);
  }
  if (vitalsParts.length > 0) {
    lines.push('');
    lines.push(vitalsParts.join(' | '));
  }

  const attrs = character?.attributes || {};
  const sec = character?.secondaryStats || {};
  lines.push('');
  lines.push('| PS | AG | CO | PR | WS | IT | MC | IN | AIM | BRAWL | MOVE |');
  lines.push('|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:---:|:-----:|:----:|');
  lines.push(
    `| ${attrs.ps ?? '-'} | ${attrs.ag ?? '-'} | ${attrs.co ?? '-'} | ${attrs.pr ?? '-'} | ${attrs.ws ?? '-'} | ${attrs.it ?? '-'} | ${attrs.mc ?? '-'} | ${attrs.in ?? '-'} | ${sec.aim ?? '-'} | ${sec.brawl ?? '-'} | ${sec.move ?? '-'} |`
  );

  // Top skills (> 0 aptitude)
  const rawSkills = [];
  if (Array.isArray(character?.sheetSkills)) {
    character.sheetSkills.forEach((sk) => {
      if (sk && sk.name && Number(sk.aptitude) > 0) {
        rawSkills.push({ name: sk.name, val: Number(sk.aptitude) });
      }
    });
  }
  if (rawSkills.length === 0 && Array.isArray(character?.enculturedSkills)) {
    character.enculturedSkills.forEach((sk) => {
      const val = Number(sk?.aptitude ?? sk?.rating ?? sk?.value);
      if (sk?.name && val > 0) rawSkills.push({ name: sk.name, val });
    });
  }
  if (rawSkills.length === 0 && Array.isArray(character?.bgSkills)) {
    character.bgSkills.forEach((sk) => {
      const val = Number(sk?.aptitude ?? sk?.rating ?? sk?.value);
      if (sk?.name && val > 0) rawSkills.push({ name: sk.name, val });
    });
  }
  if (rawSkills.length > 0) {
    const topSkills = rawSkills
      .sort((a, b) => b.val - a.val)
      .slice(0, 6)
      .map((s) => `${escapeCell(s.name)} (${s.val}%)`);
    lines.push('');
    lines.push(`**Notable Skills:** ${topSkills.join(', ')}`);
  }

  const bioExcerpt = stripMarkdownSnippet(character?.narrative, 220);
  if (bioExcerpt) {
    lines.push('');
    lines.push(`> *${escapeCell(bioExcerpt)}*`);
  }

  const generatorUrl = 'https://genesisrpg.com/machina/generator';
  const cleanShareUrl = String(shareUrl || '').trim();
  lines.push('');
  if (cleanShareUrl && cleanShareUrl !== generatorUrl) {
    lines.push(
      `> *Built with [theEngine](${generatorUrl}) — [View Full Character Sheet](${cleanShareUrl})*`
    );
  } else {
    lines.push(`> *Built with [theEngine](${generatorUrl})*`);
  }

  return lines.join('\n');
}

/**
 * Formats an active Combat Wizard encounter and chronological log into a Reddit-ready Markdown recap
 * linking back to the interactive Combat Wizard and /regulum/about/mcp/.
 */
export function formatCombatLogRedditMarkdown({
  encounter = {},
  presetKey = 'carakuss',
  procedure = 2,
  round = 1,
  combatLog = [],
  weaponsMap = {},
  segmentLabels = {},
  origin = 'https://genesisrpg.com'
} = {}) {
  const title = escapeCell(encounter?.title || 'Carakuss Dawn Ambush');
  const rangeM = encounter?.rangeM ?? 5.5;
  const lines = [];

  lines.push(
    `### **Genesis RPG Combat Recap — ${title}** *(Procedure ${procedure} · Round ${round} · ${rangeM}m)*`
  );

  const combatants = Array.isArray(encounter?.combatants) ? encounter.combatants : [];
  if (combatants.length > 0) {
    lines.push('');
    lines.push('| Combatant | Species | Side | Status | Weapon | Wounds |');
    lines.push('|:---|:---|:---|:---|:---|:---|');
    combatants.forEach((c) => {
      const wepName = weaponsMap[c.weaponId]?.name || c.weaponId || '-';
      const woundParts = Object.entries(c.segments || {})
        .filter(([, seg]) => seg && Number(seg.taken) > 0)
        .map(([key, seg]) => {
          const pct = seg.max ? Math.round((seg.taken / seg.max) * 100) : 0;
          const label = segmentLabels[key] || key;
          return `${label}: ${seg.taken}/${seg.max} DP (${pct}%)`;
        });
      const woundsText = woundParts.length > 0 ? woundParts.slice(0, 3).join('; ') : 'Uninjured';
      const statusText = c.awake ? 'Conscious' : 'Unconscious';
      const sideText = c.faction === 'party' ? 'Party' : 'Hostile';
      lines.push(
        `| ${escapeCell(c.name)} | ${escapeCell(c.race || 'Human')} | ${sideText} | ${statusText} | ${escapeCell(wepName)} | ${escapeCell(woundsText)} |`
      );
    });
  }

  const orderedLog = Array.isArray(combatLog) ? combatLog.slice().reverse().slice(-25) : [];
  if (orderedLog.length > 0) {
    lines.push('');
    lines.push('**Combat Log:**');
    orderedLog.forEach((entry) => {
      lines.push(`- **[R${entry.round} ${escapeCell(entry.tag)}]** ${escapeCell(entry.text)}`);
    });
  }

  const baseOrigin = String(origin || 'https://genesisrpg.com').replace(/\/+$/, '');
  const presetParam =
    presetKey === 'carakuss' || presetKey === 'andromedian'
      ? `?preset=${encodeURIComponent(presetKey)}`
      : '';
  lines.push('');
  lines.push(
    `> *Simulated with [theEngine Combat Wizard](${baseOrigin}/machina/combat${presetParam}) · [Play via AI / MCP](${baseOrigin}/regulum/about/mcp/)*`
  );

  return lines.join('\n');
}
