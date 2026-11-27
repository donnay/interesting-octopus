// Re-export single source of truth from shared/genesis-rules/adventures
export {
  ACTIVE_ADVENTURE_CONTEXT_KEY,
  ADVENTURE_HANDOFF_STORAGE_KEY,
  ADVENTURES_CATALOG,
  STARTER_TEAMS,
  advanceAdventureMilestone,
  buildAdventureEncounterPayload,
  buildAdventureNpcCombatant,
  convertCharacterToCombatant,
  escalateAdventureToCombat,
  getAdventureState,
  inferDefaultLoadout,
  initializeAdventureSession,
  loadActiveAdventureContext,
  manageSquadState,
  saveActiveAdventureContext,
  syncAdventureFromCombat,
  triggerAdventurePacingEvent
} from '@genesis-rules/adventures';
