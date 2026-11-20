import { describe, it, expect } from 'vitest';
import {
  RACES_TABLE_1,
  ATTRIBUTE_BASES,
  RACIAL_AVERAGES,
  getInfluenceMod,
  rollDie,
  rollDice,
  getEnculturedSkills,
  calculateSheetSkills,
  hydrateCharacter,
  DAMAGE_POINTS_TABLE_5
} from './chargenRules';

describe('Genesis RPG - chargenRules Data & Calculations', () => {
  describe('Races Manifest & Bases', () => {
    it('defines all core playable and archival races', () => {
      expect(RACES_TABLE_1.length).toBeGreaterThanOrEqual(13);
      const human = RACES_TABLE_1.find(r => r.key === 'human');
      expect(human).toBeDefined();
      expect(human.name).toBe('Human');
    });

    it('has attribute bases and racial averages for all major races', () => {
      const keys = ['human', 'krane', 'eebek', 'vjespere', 'tanaian', 'fenbin', 'aracnian'];
      keys.forEach(k => {
        expect(ATTRIBUTE_BASES[k]).toBeDefined();
        expect(RACIAL_AVERAGES[k]).toBeDefined();
        expect(ATTRIBUTE_BASES[k].varianceDice).toBeGreaterThanOrEqual(0);
      });
    });
  });

  describe('Dice Utilities', () => {
    it('rollDie generates integers between 1 and sides', () => {
      for (let i = 0; i < 50; i++) {
        const val = rollDie(10);
        expect(val).toBeGreaterThanOrEqual(1);
        expect(val).toBeLessThanOrEqual(10);
      }
    });

    it('rollDice rolls count dice and computes sum', () => {
      const res = rollDice(3, 10);
      expect(res.rolls.length).toBe(3);
      expect(res.sum).toBe(res.rolls.reduce((a, b) => a + b, 0));
      expect(res.sum).toBeGreaterThanOrEqual(3);
      expect(res.sum).toBeLessThanOrEqual(30);
    });
  });

  describe('Table #1-4: Influence Modifiers', () => {
    it('returns correct modifier for extreme low rolls (Hideous)', () => {
      const mod = getInfluenceMod(1);
      expect(mod.desc).toBe('Hideous');
      expect(mod.mod).toBe(-25);
    });

    it('returns Average (0 mod) for standard rolls', () => {
      const mod = getInfluenceMod(50);
      expect(mod.desc).toBe('Average');
      expect(mod.mod).toBe(0);
    });

    it('returns Stunning (+25 mod) for roll of 100', () => {
      const mod = getInfluenceMod(100);
      expect(mod.desc).toBe('Stunning');
      expect(mod.mod).toBe(25);
    });
  });

  describe('Encultured Skills & Sheet Calculations', () => {
    it('provides encultured skills for Human', () => {
      const skills = getEnculturedSkills('human');
      expect(skills.length).toBeGreaterThan(0);
      expect(skills.some(s => s.name.includes('Oxford English'))).toBe(true);
    });

    it('provides gender-distinct encultured skills for Krane', () => {
      const maleSkills = getEnculturedSkills('krane', 'Male');
      const femaleSkills = getEnculturedSkills('krane', 'Female');
      expect(maleSkills.length).toBeGreaterThan(0);
      expect(femaleSkills.length).toBeGreaterThan(0);
    });

    it('computes 69 sheet skills with overlays from encultured skills', () => {
      const attrs = { ps: 60, ag: 60, co: 60, pr: 60, ws: 60, it: 60, mc: 60, in: 60 };
      const sheet = calculateSheetSkills(attrs, 'human');
      expect(sheet.length).toBe(69);
      // Oxford English is an encultured language skill (aptitude 100)
      const languageSkill = sheet.find(s => s.enculturedSkillName && s.enculturedSkillName.includes('Oxford English'));
      expect(languageSkill).toBeDefined();
      expect(languageSkill.aptitude).toBe(100);
    });
  });

  describe('Character Hydration', () => {
    it('hydrates legacy or minimal character records with default secondary stats and damage points', () => {
      const minimal = {
        name: 'Vaughn Marie',
        race: 'Human',
        raceKey: 'human',
        attributes: { ps: 50, ag: 50, co: 50, pr: 50, ws: 50, it: 50, mc: 50, in: 50 }
      };
      const hydrated = hydrateCharacter(minimal);
      expect(hydrated.secondaryStats).toBeDefined();
      expect(hydrated.damagePoints).toBeDefined();
      expect(hydrated.damagePoints.upperHead.base).toBe(DAMAGE_POINTS_TABLE_5.upperHead.hu);
      expect(hydrated.sheetSkills).toBeDefined();
      expect(hydrated.sheetSkills.length).toBe(69);
    });
  });
});
