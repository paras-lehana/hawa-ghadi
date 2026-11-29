/**
 * The timing facts: each figure is computed from core's tables (the typical day, the travel
 * ratios, the breathing rates), each names an entry of the sources register, and the day's swing
 * drops out when there is no typical day to draw it from.
 */
import { describe, expect, it } from 'vitest';
import { HEAVY_SMOG_UGM3, INHALATION, MODE_EXPOSURE, SOURCE_IDS } from '@hawa-ghadi/core/domain';
import { timingFacts } from '../../components/home/timing-facts';
import { HOME_CLOCK } from '../../components/home/typical-clock';

function factsById(): ReadonlyMap<string, ReturnType<typeof timingFacts>[number]> {
  return new Map(timingFacts(HOME_CLOCK).map((fact) => [fact.id, fact]));
}

describe('timingFacts', () => {
  it('states three findings, each tied to an entry of the sources register', () => {
    const facts = timingFacts(HOME_CLOCK);
    expect(facts.map((fact) => fact.id)).toEqual(['day', 'travel', 'breath']);
    for (const fact of facts) expect(SOURCE_IDS.has(fact.sourceId)).toBe(true);
  });

  it('measures the typical day’s swing from its own dirtiest and cleanest hours', () => {
    const day = factsById().get('day');
    expect(day?.title).toBe('The worst hour carries 2.4 times the fine particles of the cleanest');
    expect(day?.text).toBe(
      'On a typical Delhi winter day, PM2.5 peaks at 22:00 and is lowest at 15:00.',
    );
    expect(day?.chart).toMatchObject({ kind: 'line', lowest: 15, highest: 22 });
  });

  it('quotes the heavy-smog travel ratios exactly as core holds them', () => {
    const travel = factsById().get('travel');
    const ratios = [
      MODE_EXPOSURE['car-closed-ac'].winter,
      MODE_EXPOSURE.metro.winter,
      MODE_EXPOSURE['on-foot'].winter,
    ];
    expect(travel?.text).toContain(`above ${HEAVY_SMOG_UGM3} µg/m³`);
    expect(travel?.text).toContain(
      `about ${ratios[0]} times in a closed car with AC, ${ratios[1]} times in the metro and ${ratios[2]} times on foot by the road`,
    );
    expect(travel?.chart).toMatchObject({
      kind: 'bars',
      bars: [
        { label: 'Car, closed with AC', value: ratios[0] },
        { label: 'Metro', value: ratios[1] },
        { label: 'On foot', value: ratios[2] },
      ],
      reference: { label: 'Outdoor air', value: 1 },
    });
  });

  it('compares a child’s breathing sitting still and active from the EPA rates', () => {
    const breath = factsById().get('breath');
    const [sitting] = INHALATION['6-10'].sedentary;
    const [active] = INHALATION['6-10'].moderate;
    expect(breath?.title).toBe(
      'A child at play breathes 4.6 times the air of a child sitting still',
    );
    expect(breath?.text).toContain(`about ${sitting} m³ of air an hour sitting still`);
    expect(breath?.chart).toMatchObject({
      kind: 'bars',
      bars: [{ value: sitting }, { value: active }],
    });
  });

  it('leaves out the day’s swing when there is no typical day', () => {
    expect(timingFacts(undefined).map((fact) => fact.id)).toEqual(['travel', 'breath']);
  });
});
