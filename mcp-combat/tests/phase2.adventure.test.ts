import { describe, expect, it } from 'vitest';
import {
  buildAdventureNpcCombatant,
  manageSquadState
} from '../../shared/genesis-rules/adventures.js';
import { createCustomEncounter } from '../src/engine/index.js';
import { TOOL_DEFINITIONS } from '../src/server/tools.js';
import { EncounterStore } from '../src/state/store.js';

const TOOL_MAP = new Map(TOOL_DEFINITIONS.map((t) => [t.name, t]));

describe('Phase 2: Adventure Setup, Formula Approach, Pacing & Squad MCP Tools', () => {
  it('initializes preset & custom Formula Approach sessions and inspects state', async () => {
    const store = new EncounterStore();

    const initPreset = await TOOL_MAP.get('adventure_initialize_session')!.execute(
      {
        session_id: 'adv-sedna-test',
        adventure_id: 'sedna-rendezvous',
        scenario_id: 'search-rescue',
        squad_id: 'starter-icarus-away'
      },
      store
    );

    expect(initPreset.session_id).toBe('adv-sedna-test');
    expect(initPreset.procedure).toBe(3);
    expect(initPreset.in_media_res).toBe(true);

    const stateCheck = await TOOL_MAP.get('adventure_get_state')!.execute(
      { session_id: 'adv-sedna-test' },
      store
    );
    expect((stateCheck.summary as any).progress).toContain('0/4');
    expect((stateCheck.summary as any).epiphanyUnlocked).toBe(false);

    const customInit = await TOOL_MAP.get('adventure_initialize_session')!.execute(
      {
        adventure_id: 'custom-adventure',
        custom_adventure: {
          title: 'Orbital Relay 9 Rescue',
          themeThesis: 'Silent machinery hides human betrayal.',
          lure: 'A distress ping cracks open an uncharted hyper-lane buoy.',
          motivation: 'Recover the missing cryo-core before radiation spike.',
          disclosureEpiphany: 'The relay overseer faked the solar flare to scuttle evidence.',
          conclusion: 'Dock the core back aboard E.S. Icarus and transmit telemetry.',
          inMediaRes: true,
          littleAccomplishments: [
            {
              id: 'm1',
              title: 'Breach Outer Airlock',
              location: 'Relay 9 Exterior',
              readAloud: 'Frost vents across the hull as you seal magnetic boots.',
              recommendedProcedure: 2,
              inMediaRes: true,
              airTempC: 18,
              humidityPct: 30,
              windKmh: 0,
              disclosureClue: 'Manual override shows recent crew access.'
            }
          ]
        }
      },
      store
    );
    expect(customInit.title).toBe('Orbital Relay 9 Rescue');
    expect((customInit.adventure_state as any).themeThesis).toContain('Silent machinery');
    expect((customInit.adventure_state as any).disclosureEpiphany).toContain('scutt');
  });

  it('constructs Type I Static vs Type II Dynamic NPCs deterministically', () => {
    const type1 = buildAdventureNpcCombatant({
      id: 'grunt-1',
      name: 'Syndicate Trooper',
      role: 'Type I Static Enforcer',
      npcType: 'type1_static',
      faction: 'hostile',
      race: 'Human',
      weaponId: 'policeLaser',
      armorId: 'armoredVest',
      alertness: 'Combat',
      stance: 'standing'
    });
    expect(type1.stats.PS).toBe(50);
    expect(type1.segments.upperTorso?.max).toBe(28);

    const type2 = buildAdventureNpcCombatant(
      {
        id: 'dyn-chief',
        name: 'Krell Boss',
        role: 'Type II Dynamic NPC',
        npcType: 'type2_dynamic',
        faction: 'hostile',
        race: 'Low Kaa',
        weaponId: 'fusionRifle',
        armorId: 'prismSuit',
        alertness: 'Expecting',
        stance: 'coverHalf',
        persona: 'Ruthless black-market strategist.'
      },
      { rngSeed: 'boss-seed-42' }
    );
    expect(type2.race).toBe('Low Kaa');
    expect(type2.aiPersona).toContain('Ruthless');
    expect(type2.ap).toBe(type2.stats.AG);
  });

  it('advances milestones, deducts Table #2.10 water & updates Table #2.9 efficiency, and unlocks Epiphany', async () => {
    const store = new EncounterStore();
    await TOOL_MAP.get('adventure_initialize_session')!.execute(
      {
        session_id: 'carakuss-life-adv',
        adventure_id: 'carakuss-frontier',
        squad_id: 'starter-carakuss-watch',
        water_reserve_liters: 8
      },
      store
    );

    const step1 = await TOOL_MAP.get('adventure_advance_milestone')!.execute(
      {
        session_id: 'carakuss-life-adv',
        hours_elapsed: 4,
        outcome_note: 'Survived Vaughn dawn ambush and decrypted wrist-comm.'
      },
      store
    );
    expect(step1.completed_milestone).toBe('camp-dawn-ambush');
    expect((step1.environmental_clock as any).waterUsedThisStepLiters).toBeGreaterThan(0);
    expect(step1.epiphany_unlocked).toBe(true);

    const step2 = await TOOL_MAP.get('adventure_advance_milestone')!.execute(
      {
        session_id: 'carakuss-life-adv',
        hours_elapsed: 6,
        average_load_kg: 30
      },
      store
    );
    expect(step2.completed_milestone).toBe('deep-jungle-pursuit');
    expect((step2.adventure_state as any).status).toBe('concluded');
    expect((step2.environmental_clock as any).totalElapsedHours).toBe(10);
  });

  it('escalates adventure scene to CombatStore encounter and syncs wounds, ammo & +1 COM PP back', async () => {
    const store = new EncounterStore();
    await TOOL_MAP.get('adventure_initialize_session')!.execute(
      {
        session_id: 'rose-escalate-test',
        adventure_id: 'andromedian-rose',
        squad_id: 'starter-rose-escort'
      },
      store
    );

    const escalated = await TOOL_MAP.get('adventure_escalate_to_combat')!.execute(
      {
        session_id: 'rose-escalate-test',
        mode: 'escalate',
        procedure: 2
      },
      store
    );
    const encId = escalated.encounter_id as string;
    expect(encId).toBeTruthy();
    expect(escalated.next_recommended_tool).toBe('machina_step2_primary_attack');

    // Simulate Nixole taking an attack & spending 1 ammo in Combat, then receiving a wound
    const encState = store.get(encId)!;
    const nixoleCombatant = encState.combatants.find((c) => c.id === 'starter-nixole')!;
    nixoleCombatant.ammo -= 1;
    nixoleCombatant.segments.upperTorso!.taken = 6;
    store.commit(encState, true);

    const synced = await TOOL_MAP.get('adventure_escalate_to_combat')!.execute(
      {
        session_id: 'rose-escalate-test',
        mode: 'sync_outcome',
        encounter_id: encId
      },
      store
    );

    const syncedChars = synced.synced_characters as Array<Record<string, any>>;
    const nixoleSync = syncedChars.find((c) => c.id === 'starter-nixole')!;
    expect(nixoleSync.totalTaken).toBe(6);
    expect(nixoleSync.ammoRemaining).toBe(nixoleCombatant.ammo);
    expect(nixoleSync.comPerformanceAdded).toBe(1);

    const advAfter = store.getAdventure('rose-escalate-test')!;
    const nixoleRoster = advAfter.partyRoster.find((c) => c.id === 'starter-nixole')!;
    expect(nixoleRoster.vitals?.performancePoints?.COM).toBe(1);
    expect(nixoleRoster.vitals?.combatSegments).toBeTruthy();
  });

  it('triggers Keep the Action Alive pacing event and steps down Procedure 3 -> 2 -> 1', async () => {
    const store = new EncounterStore();
    await TOOL_MAP.get('adventure_initialize_session')!.execute(
      {
        session_id: 'pacing-test',
        adventure_id: 'carakuss-frontier',
        procedure: 3
      },
      store
    );

    const p1 = await TOOL_MAP.get('adventure_trigger_pacing_event')!.execute(
      {
        session_id: 'pacing-test',
        reason: 'Squad spent 15 minutes arguing at camp perimeter',
        manualRolls: [2]
      },
      store
    );
    expect(p1.previous_procedure).toBe(3);
    expect(p1.new_procedure).toBe(2);
    expect((p1.pacing_event as any).pressureLevel).toBe(1);
    expect((p1.mathAudit as any).rollSource).toBe('manual');

    const p2 = await TOOL_MAP.get('adventure_trigger_pacing_event')!.execute(
      {
        session_id: 'pacing-test',
        manualRolls: [4]
      },
      store
    );
    expect(p2.previous_procedure).toBe(2);
    expect(p2.new_procedure).toBe(1);
    expect((p2.pacing_event as any).narrowedOptions).toHaveLength(2);
  });

  it('manages squad control modes (pc vs aiPC), doctrines, personas, and loadouts', async () => {
    const store = new EncounterStore();
    const res = await TOOL_MAP.get('squad_manage_state')!.execute(
      {
        squad_id: 'custom-squad-1',
        action: 'get',
        starter_preset_id: 'starter-rose-escort'
      },
      store
    );
    expect(res.member_count).toBe(3);

    const updatedDoctrine = await TOOL_MAP.get('squad_manage_state')!.execute(
      {
        squad_id: 'custom-squad-1',
        action: 'set_doctrine',
        character_id: 'starter-nixole',
        control_mode: 'aiPC',
        ai_doctrine: 'cautious_recon',
        ai_persona: 'Sharp-eyed Low Kaa sniper covering rooftop flanks.',
        weapon_id: 'policeLaser',
        armor_id: 'prismSuit'
      },
      store
    );
    const nixole = (updatedDoctrine.squad as any).members.find(
      (m: any) => m.characterId === 'starter-nixole'
    );
    expect(nixole.controlMode).toBe('aiPC');
    expect(nixole.aiDoctrine).toBe('cautious_recon');
    expect(nixole.defaultWeaponId).toBe('policeLaser');
    expect(nixole.defaultArmorId).toBe('prismSuit');

    // Direct function check on manageSquadState
    const pureRes = manageSquadState(updatedDoctrine.squad as any, {
      action: 'upsert_member',
      member: {
        characterId: 'recruit-1',
        name: 'Tala',
        raceKey: 'human',
        controlMode: 'aiPC',
        aiDoctrine: 'bodyguard'
      }
    });
    expect(pureRes.squad.members).toHaveLength(4);
    expect(createCustomEncounter).toBeDefined();
  });
});
