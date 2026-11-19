/**
 * Tests for the GRAP engine (grap.ts).
 *
 * Responsibility: pin the stage the forecast implies from the worst daily index, NCR places only, and the stage's restrictions. Boundary: thresholds come from the domain table; the engine never claims a stage is in force.
 */
import { describe, expect, it } from 'vitest';
import { GRAP_NOTE, GRAP_STAGE_ABOVE, GRAP_STAGES } from '../domain/air/grap.js';
import { buildGrap } from '../engine/grap.js';
import { createTrace } from '../engine/trace.js';
import type { Place } from '../schemas/household.js';

const delhi: Place = {
  name: 'Dwarka',
  region: 'National Capital Territory of Delhi',
  countryCode: 'IN',
  lat: 28.6,
  lon: 77.1,
};
const mumbai: Place = {
  name: 'Mumbai',
  region: 'Maharashtra',
  countryCode: 'IN',
  lat: 19.1,
  lon: 72.9,
};

describe('buildGrap', () => {
  const edges = GRAP_STAGE_ABOVE.flatMap((above, index) => [
    { aqi: above, stage: index },
    { aqi: above + 1, stage: index + 1 },
  ]);
  it.each(edges)(
    'AQI $aqi in the NCR implies stage $stage (thresholds are strictly above)',
    ({ aqi, stage }) => {
      expect(buildGrap(delhi, [aqi], createTrace()).impliedStage).toBe(stage);
    },
  );
  it('uses the worst daily index of the planned days and lists that stage’s restrictions', () => {
    const grap = buildGrap(delhi, [150, 320], createTrace());
    expect(grap).toMatchObject({
      applies: true,
      impliedStage: 2,
      basisAqi: 320,
      traceIds: ['grap'],
    });
    expect(grap.restrictions).toEqual(GRAP_STAGES[2].restrictions);
  });
  it('implies no stage and lists nothing at or below 200 or with no days', () => {
    expect(buildGrap(delhi, [200], createTrace())).toMatchObject({
      impliedStage: 0,
      restrictions: [],
    });
    expect(buildGrap(delhi, [], createTrace())).toMatchObject({ impliedStage: 0, basisAqi: 0 });
  });
  it('implies nothing outside the NCR however bad the air, and nothing for another region inside the box', () => {
    expect(buildGrap(mumbai, [500], createTrace())).toMatchObject({
      applies: false,
      impliedStage: 0,
      basisAqi: 500,
      restrictions: [],
    });
    expect(buildGrap({ ...delhi, region: 'Maharashtra' }, [500], createTrace()).applies).toBe(
      false,
    );
    expect(
      buildGrap({ name: 'Delhi', countryCode: 'IN', lat: 28.6, lon: 77.1 }, [500], createTrace())
        .applies,
    ).toBe(true);
  });
  it('logs a sourced entry that never says a stage is in force', () => {
    const trace = createTrace();
    buildGrap(delhi, [320], trace);
    const [entry] = trace.entries();
    expect(entry).toMatchObject({
      id: 'grap',
      grade: 'A',
      sourceIds: ['caqm-grap', 'caqm-orders'],
    });
    expect(entry?.rule).toContain(GRAP_NOTE);
    expect(buildGrap(mumbai, [320], createTrace()).applies).toBe(false);
  });
});
