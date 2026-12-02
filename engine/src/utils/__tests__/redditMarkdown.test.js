import { describe, expect, it } from 'vitest';
import {
  formatCharacterRedditMarkdown,
  formatCombatLogRedditMarkdown
} from '../redditMarkdown';

describe('redditMarkdown formatters', () => {
  it('formats a character statblock with pipe-escaped table cells, skills, and /share/<id> link', () => {
    const md = formatCharacterRedditMarkdown(
      {
        id: 'nixole-1',
        name: 'Nixole | Scout',
        raceName: 'Low Kaa',
        sex: 'Female',
        controlMode: 'aiPC',
        aiDoctrine: 'medic_support',
        attributes: { ps: 45, ag: 62, co: 58, pr: 54, ws: 68, it: 79, mc: 74, in: 66 },
        secondaryStats: { aim: 64, brawl: 53, move: 60 },
        vitals: { age: 29, height: 1.48, mass: 46, wealth: 1200, occupationName: 'Xenobiologist' },
        sheetSkills: [
          { name: 'Xenobiology', aptitude: 82 },
          { name: 'First Aid | Field', aptitude: 75 }
        ],
        narrative: '**Field researcher** studying Carakuss flora.'
      },
      'https://genesisrpg.com/share/nixole-1'
    );

    expect(md).toContain('### **Nixole \\| Scout** — Low Kaa Xenobiologist *(Genesis RPG · aiPC (medic_support))*');
    expect(md).toContain('| 45 | 62 | 58 | 54 | 68 | 79 | 74 | 66 | 64 | 53 | 60 |');
    expect(md).toContain('**Notable Skills:** Xenobiology (82%), First Aid \\| Field (75%)');
    expect(md).toContain('> *Field researcher studying Carakuss flora.*');
    expect(md).toContain('[View Full Character Sheet](https://genesisrpg.com/share/nixole-1)');
  });

  it('formats a combat recap chronologically with combatant status table and links', () => {
    const md = formatCombatLogRedditMarkdown({
      encounter: {
        title: 'Carakuss Dawn Ambush',
        rangeM: 5.5,
        combatants: [
          {
            id: 'vaughn',
            name: 'Vaughn',
            race: 'Human',
            faction: 'hostile',
            awake: true,
            weaponId: 'fusionRifle',
            segments: {}
          },
          {
            id: 'nixole',
            name: 'Nixole',
            race: 'Low Kaa',
            faction: 'party',
            awake: false,
            weaponId: 'autoPistol',
            segments: { rightArm: { taken: 27, max: 22 } }
          }
        ]
      },
      presetKey: 'carakuss',
      procedure: 3,
      round: 2,
      combatLog: [
        { id: '2', round: 2, tag: 'DAMAGE', text: 'Right Shoulder takes 27 DP [DISABLED!]' },
        { id: '1', round: 1, tag: 'SCENE', text: 'Encounter started at 5.5m.' }
      ],
      weaponsMap: {
        fusionRifle: { name: 'Fusion Rifle' },
        autoPistol: { name: 'Auto Pistol' }
      },
      segmentLabels: { rightArm: 'Right Arm' }
    });

    expect(md).toContain('### **Genesis RPG Combat Recap — Carakuss Dawn Ambush** *(Procedure 3 · Round 2 · 5.5m)*');
    expect(md).toContain('| Nixole | Low Kaa | Party | Unconscious | Auto Pistol | Right Arm: 27/22 DP (123%) |');
    const idxScene = md.indexOf('[R1 SCENE]');
    const idxDmg = md.indexOf('[R2 DAMAGE]');
    expect(idxScene).toBeGreaterThan(-1);
    expect(idxDmg).toBeGreaterThan(idxScene);
    expect(md).toContain('https://genesisrpg.com/machina/combat?preset=carakuss');
    expect(md).toContain('https://genesisrpg.com/regulum/about/mcp/');
  });
});
