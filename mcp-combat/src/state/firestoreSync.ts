import { z } from 'zod';

/**
 * Optional Firestore REST v1 Sync Client (`Mode B: Optional Live Cloud Sync`).
 * When omitted or disabled, theEngine MCP tools run 100% locally in memory or JSON pass-through
 * with zero Firebase authentication required.
 */

export const FirestoreSyncInputSchema = z
  .object({
    enabled: z
      .boolean()
      .optional()
      .describe('Set true (or omit when idToken/FIREBASE_ID_TOKEN is provided) to sync mutations back to Cloud Firestore.'),
    projectId: z
      .string()
      .min(1)
      .optional()
      .describe('Firebase project ID (defaults to "genesisrpg-site").'),
    userId: z
      .string()
      .min(1)
      .optional()
      .describe('Owner Firebase Auth UID for users/{userId}/characters/{characterId} sync.'),
    characterId: z
      .string()
      .min(1)
      .optional()
      .describe('Firestore character document ID to update.'),
    squadId: z
      .string()
      .min(1)
      .optional()
      .describe('Firestore teams/{squadId} document ID to update.'),
    adventureId: z
      .string()
      .min(1)
      .optional()
      .describe('Firestore adventures/{adventureId} document ID to update.'),
    idToken: z
      .string()
      .min(1)
      .optional()
      .describe('Firebase Auth ID token (Bearer token) authorizing the write against firestore.rules.')
  })
  .describe('Optional live Cloud Firestore sync target so human players see MCP updates live in /machina/.');

export type FirestoreSyncInput = z.infer<typeof FirestoreSyncInputSchema>;

export interface FirestoreSyncContext {
  idToken?: string;
}

export interface FirestoreSyncResult {
  synced: boolean;
  targets: string[];
  skippedReason?: string;
  errors?: string[];
}

function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

async function patchFirestoreDocument(params: {
  projectId: string;
  documentPath: string;
  fields: Record<string, unknown>;
  idToken: string;
}): Promise<void> {
  const fieldPaths = Object.keys(params.fields);
  if (fieldPaths.length === 0) return;

  const maskQuery = fieldPaths
    .map((fp) => `updateMask.fieldPaths=${encodeURIComponent(fp)}`)
    .join('&');
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    params.projectId
  )}/databases/(default)/documents/${params.documentPath}?${maskQuery}`;

  const firestoreFields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params.fields)) {
    firestoreFields[k] = toFirestoreValue(v);
  }

  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.idToken}`
    },
    body: JSON.stringify({ fields: firestoreFields })
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw new Error(`Firestore sync HTTP ${res.status} on ${params.documentPath}: ${bodyText}`);
  }
}

export async function syncMutationToFirestore(
  syncConfig: FirestoreSyncInput | undefined,
  ctx: FirestoreSyncContext | undefined,
  payload: {
    character?: Record<string, unknown>;
    squad?: Record<string, unknown>;
    adventure?: Record<string, unknown>;
  }
): Promise<FirestoreSyncResult> {
  if (!syncConfig || syncConfig.enabled === false) {
    return { synced: false, targets: [], skippedReason: 'NOT_REQUESTED' };
  }

  const token = syncConfig.idToken || ctx?.idToken || process.env.FIREBASE_ID_TOKEN;
  if (!token) {
    return {
      synced: false,
      targets: [],
      skippedReason: 'NO_ID_TOKEN_PROVIDED (running safely in local/stateless mode)'
    };
  }

  const projectId = syncConfig.projectId || process.env.FIREBASE_PROJECT_ID || 'genesisrpg-site';
  const targets: string[] = [];
  const errors: string[] = [];

  if (payload.character && syncConfig.characterId) {
    const charDoc = payload.character;
    const fieldsToSync: Record<string, unknown> = {};
    if (charDoc.attributes !== undefined) fieldsToSync.attributes = charDoc.attributes;
    if (charDoc.secondaryStats !== undefined) fieldsToSync.secondaryStats = charDoc.secondaryStats;
    if (charDoc.damagePoints !== undefined) fieldsToSync.damagePoints = charDoc.damagePoints;
    if (charDoc.sheetSkills !== undefined) fieldsToSync.sheetSkills = charDoc.sheetSkills;
    if (charDoc.vitals !== undefined) fieldsToSync.vitals = charDoc.vitals;

    if (syncConfig.userId) {
      const path = `users/${syncConfig.userId}/characters/${syncConfig.characterId}`;
      try {
        await patchFirestoreDocument({ projectId, documentPath: path, fields: fieldsToSync, idToken: token });
        targets.push(path);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }

    if (charDoc.isPublic) {
      const pubPath = `public_characters/${syncConfig.characterId}`;
      try {
        await patchFirestoreDocument({ projectId, documentPath: pubPath, fields: fieldsToSync, idToken: token });
        targets.push(pubPath);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (payload.squad && syncConfig.squadId) {
    const squadPath = `teams/${syncConfig.squadId}`;
    const fieldsToSync: Record<string, unknown> = {};
    if (payload.squad.members !== undefined) fieldsToSync.members = payload.squad.members;
    if (payload.squad.memberIds !== undefined) fieldsToSync.memberIds = payload.squad.memberIds;
    if (payload.squad.adventureState !== undefined) fieldsToSync.adventureState = payload.squad.adventureState;
    try {
      await patchFirestoreDocument({ projectId, documentPath: squadPath, fields: fieldsToSync, idToken: token });
      targets.push(squadPath);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  if (payload.adventure && syncConfig.adventureId) {
    const advPath = `adventures/${syncConfig.adventureId}`;
    try {
      await patchFirestoreDocument({
        projectId,
        documentPath: advPath,
        fields: payload.adventure,
        idToken: token
      });
      targets.push(advPath);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  return {
    synced: targets.length > 0 && errors.length === 0,
    targets,
    ...(errors.length > 0 ? { errors } : {})
  };
}
