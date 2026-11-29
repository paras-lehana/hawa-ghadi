/**
 * The GRAP stage the forecast implies for a place in the NCR.
 *
 * Responsibility: compare the worst daily index of the planned days with CAQM's thresholds (the
 * schedule dated 29.09.2026) and list what that stage restricts. Boundary: pure; it never says a
 * stage is in force (CAQM announces the actual stage), and places outside the NCR get no stage.
 */
import { GRAP_NOTE, GRAP_STAGES, GRAP_STAGE_ABOVE, isNcrPlace } from '../domain/air/grap.js';
import type { Place } from '../schemas/household.js';
import type { Grap } from '../schemas/plan.js';
import { TRACE_IDS, type TraceLog } from './trace.js';

/** The stage a daily index implies: how many of the thresholds it is above. */
function stageFor(aqi: number): Grap['impliedStage'] {
  const stage = GRAP_STAGE_ABOVE.filter((above) => aqi > above).length;
  return stage === 1 || stage === 2 || stage === 3 || stage === 4 ? stage : 0;
}

/**
 * The implied stage, its basis and restrictions, with a trace entry for "Why this?".
 * @example
 * buildGrap({ name: 'Dwarka', region: 'Delhi', countryCode: 'IN', lat: 28.6, lon: 77.1 }, [320, 280], trace).impliedStage; // 2
 */
export function buildGrap(place: Place, dailyAqis: readonly number[], trace: TraceLog): Grap {
  const applies = isNcrPlace(place);
  const basisAqi = Math.max(0, ...dailyAqis);
  const stage = applies ? stageFor(basisAqi) : 0;
  const info = stage === 0 ? undefined : GRAP_STAGES[stage];
  const id = trace.add({
    id: TRACE_IDS.grap,
    rule: applies
      ? `The worst daily index in the forecast is ${basisAqi}, which implies ${info?.name ?? 'no GRAP stage'}. ${GRAP_NOTE}`
      : 'GRAP is the Delhi NCR plan; this place is outside the NCR, so no stage is implied.',
    inputs: [
      { label: 'Worst daily AQI estimate', value: String(basisAqi) },
      { label: 'Stage starts above', value: GRAP_STAGE_ABOVE.join(', ') },
    ],
    formula: `stage = number of CAQM thresholds (${GRAP_STAGE_ABOVE.join(', ')}) below the worst of the 24-hour indices ending 16:00`,
    sourceIds: ['caqm-grap', 'caqm-orders'],
    grade: 'A',
  });
  return {
    applies,
    impliedStage: stage,
    basisAqi,
    restrictions: info === undefined ? [] : [...info.restrictions],
    traceIds: [id],
  };
}
