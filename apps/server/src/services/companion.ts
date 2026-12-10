import { type CompanionScript, CompanionScriptSchema, defaultCompanionScript } from '@viikly/shared';
import { getConfigValue } from '../db/database.js';

/** Stored script, or the shipped defaults when nothing (valid) has been saved yet. */
export async function getCompanionScript(db: D1Database): Promise<CompanionScript> {
  const stored = await getConfigValue<unknown>(db, 'companion_script');
  if (stored == null) return defaultCompanionScript();
  const parsed = CompanionScriptSchema.safeParse(stored);
  return parsed.success ? parsed.data : defaultCompanionScript();
}

export function toPublicCompanionScript(script: CompanionScript): CompanionScript {
  // Disabled → the front-end gets the same shape with every pool empty
  return script.enabled ? script : CompanionScriptSchema.parse({ enabled: false });
}
