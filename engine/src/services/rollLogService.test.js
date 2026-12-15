import { describe, it, expect, beforeEach } from 'vitest';
import {
  evaluatePercentileCheck,
  recordDiceRoll,
  getRollLog,
  clearLocalRollLog,
  mergeRemoteTeamRolls,
  getTrayUiState,
  openFloatingDiceTray,
  toggleFloatingDiceTray,
  formatRollLogAsCsv,
  formatRollLogAsJson,
  getRollerDisplayName,
  buildRollMathAudit
} from './rollLogService';

describe('rollLogService', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('evaluates percentile checks with roll-under pass/fail, signed margin, and critical bounds', () => {
    const passCheck = evaluatePercentileCheck(28, 65, '1:100sd');
    expect(passCheck.passed).toBe(true);
    expect(passCheck.margin).toBe(37);
    expect(passCheck.outcomeLabel).toBe('PASS');
    expect(passCheck.critical).toBeNull();

    const critSuccess = evaluatePercentileCheck(3, 45, '1:100sd');
    expect(critSuccess.passed).toBe(true);
    expect(critSuccess.critical).toBe('Critical Success');
    expect(critSuccess.outcomeLabel).toBe('CRIT PASS');

    const critFail = evaluatePercentileCheck(98, 70, '1:100sd');
    expect(critFail.passed).toBe(false);
    expect(critFail.margin).toBe(-28);
    expect(critFail.critical).toBe('Critical Failure');
    expect(critFail.outcomeLabel).toBe('CRIT FAIL');
  });

  it('records normalized gameplay and manual rolls into persistent localStorage ring buffer', () => {
    const entry1 = recordDiceRoll({
      playerName: 'Kevin',
      characterName: 'Vaughn',
      source: 'combat',
      notation: '1:100sd',
      count: 1,
      sides: 100,
      rolls: [21],
      sum: 21,
      label: 'Surprise Check',
      target: 52
    });

    expect(entry1.passed).toBe(true);
    expect(entry1.margin).toBe(31);
    expect(getRollerDisplayName(entry1)).toBe('Vaughn (Kevin)');

    const log = getRollLog();
    expect(log).toHaveLength(1);
    expect(log[0].id).toBe(entry1.id);

    clearLocalRollLog();
    expect(getRollLog()).toHaveLength(0);
  });

  it('merges remote squad rolls deduplicated by id and ordered newest-first', () => {
    const local = recordDiceRoll({
      id: 'roll_local_1',
      timestampIso: '2026-11-29T12:00:00.000Z',
      playerName: 'Operative A',
      notation: '1:100sd',
      rolls: [42],
      sum: 42
    });

    const merged = mergeRemoteTeamRolls(
      [
        {
          id: 'roll_remote_2',
          timestampIso: '2026-11-29T12:01:00.000Z',
          playerName: 'Operative B',
          characterName: 'Nixole',
          source: 'life',
          notation: '1:100sd',
          count: 1,
          sides: 100,
          rolls: [18],
          sum: 18,
          label: 'Zero-G EVA Check',
          target: 60,
          passed: true,
          margin: 42,
          outcomeLabel: 'PASS'
        },
        local
      ],
      'team_alpha'
    );

    expect(merged).toHaveLength(2);
    expect(merged[0].id).toBe('roll_remote_2');
    expect(merged[0].teamId).toBe('team_alpha');
    expect(merged[1].id).toBe('roll_local_1');
  });

  it('toggles tray UI open/minimized state and exports JSON and CSV cleanly', () => {
    expect(getTrayUiState().isOpen).toBe(false);
    openFloatingDiceTray({ rollerName: 'Cmdr. Pendleton' });
    expect(getTrayUiState().isOpen).toBe(true);
    expect(getTrayUiState().rollerName).toBe('Cmdr. Pendleton');

    toggleFloatingDiceTray();
    expect(getTrayUiState().isOpen).toBe(false);

    recordDiceRoll({
      id: 'roll_csv_1',
      playerName: 'Cmdr. Pendleton',
      source: 'flight',
      notation: '1:100sd',
      rolls: [34],
      sum: 34,
      label: 'Astrogation, Sol -> Alpha Centauri',
      target: 68
    });

    const csv = formatRollLogAsCsv();
    expect(csv).toContain('Timestamp,Roller,Player');
    expect(csv).toContain('"Astrogation, Sol -> Alpha Centauri"');
    expect(csv).toContain('PASS');

    const json = JSON.parse(formatRollLogAsJson());
    expect(json).toHaveLength(1);
    expect(json[0].id).toBe('roll_csv_1');
  });

  it('buildRollMathAudit returns null for missing entries and canonical MathAudit for multi-die & percentile rolls', () => {
    expect(buildRollMathAudit(null)).toBeNull();

    const multiAudit = buildRollMathAudit({
      notation: '3:10sd',
      sides: 10,
      rolls: [4, 7, 9],
      sum: 20,
      label: 'Attribute Roll',
      target: null,
      source: 'tray'
    });
    expect(multiAudit).toMatchObject({
      engine: 'theEngine',
      ruleset: 'Caudex Regulum',
      rollSource: 'random',
      effectiveTarget: null
    });
    expect(multiAudit.rollsUsed).toHaveLength(3);
    expect(multiAudit.formulas[0]).toContain('[ 4 + 7 + 9 ] = 20');

    const checkAudit = buildRollMathAudit({
      notation: '1:100sd',
      sides: 100,
      rolls: [28],
      sum: 28,
      label: 'Astrogation',
      target: 65,
      passed: true,
      margin: 37,
      outcomeLabel: 'PASS',
      source: 'flight'
    });
    expect(checkAudit.effectiveTarget).toBe(65);
    expect(checkAudit.rollsUsed).toEqual([
      expect.objectContaining({ sides: 100, value: 28, source: 'random' })
    ]);
    expect(checkAudit.formulas.some((f) => f.includes('28 <= 65% => PASS (margin +37)'))).toBe(true);
  });
});
