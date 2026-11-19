/**
 * Four sample households that fill the form but never run: "Try a sample family".
 *
 * Responsibility: realistic inputs chosen so the engine gives visibly different plans: a Delhi
 * family where a grandmother's evening walk moves to the afternoon and a scooter commute meets the
 * metro; a Lucknow school run by auto with three children and no purifier; a Bengaluru cyclist in
 * a sealed home with a right-sized purifier, where the air is mostly fine; and a Noida society
 * organiser who also fills the community form. Boundary: data only (positions rounded to 0.1 degree
 * as the form would); a test parses every sample with the contract schemas. Names are invented.
 */
import { type Sample, delhi, home, outing, person, up } from './samples-kit.js';

export type { Sample } from './samples-kit.js';

export const SAMPLES: readonly Sample[] = [
  {
    id: 'dwarka-family',
    title: 'Dwarka family',
    blurb: 'An asthmatic grandmother, a school bus and a scooter commute.',
    household: {
      place: { name: 'Dwarka', ...delhi, lat: 28.6, lon: 77.1 },
      language: 'en',
      people: [
        person('p1', 'Papa', '16-60'),
        person('p2', 'Mummy', '16-60'),
        person('p3', 'Dadi', '61-plus', ['asthma']),
        person('p4', 'Aarav', '6-10'),
      ],
      routines: [
        outing({
          id: 'r1',
          kind: 'school-run',
          label: 'School bus',
          personIds: ['p4'],
          start: '07:15',
          durationMin: 30,
          mode: 'school-bus',
          distanceKm: 6,
        }),
        outing({
          id: 'r2',
          kind: 'commute',
          label: 'Papa to office',
          personIds: ['p1'],
          start: '09:00',
          durationMin: 35,
          mode: 'two-wheeler',
          distanceKm: 12,
          modeCanChange: true,
        }),
        outing({
          id: 'r3',
          kind: 'walk',
          label: 'Dadi evening walk',
          personIds: ['p3'],
          start: '18:00',
          durationMin: 40,
          mode: 'on-foot',
          timing: { kind: 'flexible', earliest: '14:00', latest: '18:30' },
        }),
        outing({
          id: 'r4',
          kind: 'outdoor-play',
          label: 'Aarav in the park',
          personIds: ['p4'],
          start: '17:00',
          durationMin: 60,
          mode: 'on-foot',
          timing: { kind: 'flexible', earliest: '14:30', latest: '17:30' },
        }),
      ],
      home: home({ bedroomM2: 14, habits: ['incense'] }),
    },
  },
  {
    id: 'lucknow-school-run',
    title: 'Lucknow school run',
    blurb: 'Three children in one auto, a leaky flat and a mosquito coil.',
    household: {
      place: { name: 'Lucknow', ...up, lat: 26.9, lon: 80.9 },
      language: 'hi',
      people: [
        person('p1', 'Mummy', '16-60'),
        person('p2', 'Riya', '6-10'),
        person('p3', 'Kabir', '11-15'),
      ],
      routines: [
        outing({
          id: 'r1',
          kind: 'school-run',
          label: 'School drop by auto',
          personIds: ['p1', 'p2', 'p3'],
          start: '07:30',
          durationMin: 35,
          mode: 'auto',
          distanceKm: 5,
          modeCanChange: true,
        }),
        outing({
          id: 'r2',
          kind: 'school-run',
          label: 'School pick-up by auto',
          personIds: ['p1', 'p2', 'p3'],
          start: '13:45',
          durationMin: 35,
          mode: 'auto',
          distanceKm: 5,
          modeCanChange: true,
          timing: { kind: 'flexible', earliest: '13:30', latest: '14:15' },
        }),
        outing({
          id: 'r3',
          kind: 'exercise',
          label: 'Kabir cricket',
          personIds: ['p3'],
          start: '17:00',
          durationMin: 60,
          mode: 'on-foot',
          timing: { kind: 'flexible', earliest: '15:00', latest: '17:30' },
        }),
      ],
      home: home({
        windowSeal: 'leaky',
        bedroomM2: 12,
        ceilingM: 2.7,
        cooking: 'png',
        habits: ['mosquito-coil'],
        budget: 'under-2000',
      }),
    },
  },
  {
    id: 'bengaluru-cyclist',
    title: 'Bengaluru cyclist',
    blurb: 'A sealed home with a purifier and a cycle commute; the air is mostly fine.',
    household: {
      place: { name: 'Bengaluru', region: 'Karnataka', countryCode: 'IN', lat: 13.0, lon: 77.6 },
      language: 'en',
      people: [person('p1', 'Me', '16-60')],
      routines: [
        outing({
          id: 'r1',
          kind: 'commute',
          label: 'Cycle to office',
          personIds: ['p1'],
          start: '08:30',
          durationMin: 30,
          mode: 'cycle',
          distanceKm: 8,
          modeCanChange: true,
          timing: { kind: 'flexible', earliest: '07:00', latest: '10:00' },
        }),
        outing({
          id: 'r2',
          kind: 'exercise',
          label: 'Evening run',
          personIds: ['p1'],
          start: '18:30',
          durationMin: 45,
          mode: 'on-foot',
          timing: { kind: 'flexible', earliest: '05:30', latest: '19:30' },
        }),
      ],
      home: home({
        windowSeal: 'well-sealed',
        bedroomM2: 16,
        ceilingM: 2.8,
        purifierCadrM3h: 250,
        cooking: 'induction',
        budget: 'any',
      }),
    },
  },
  {
    id: 'noida-society',
    title: 'Noida society organiser',
    blurb: 'A housing-society organiser: also fills the community advisory for 200 families.',
    household: {
      place: { name: 'Noida', ...up, lat: 28.5, lon: 77.4 },
      language: 'en',
      people: [person('p1', 'Organiser', '16-60')],
      routines: [
        outing({
          id: 'r1',
          kind: 'walk',
          label: 'Morning walk',
          personIds: ['p1'],
          start: '06:30',
          durationMin: 45,
          mode: 'on-foot',
          timing: { kind: 'flexible', earliest: '06:00', latest: '10:00' },
        }),
        outing({
          id: 'r2',
          kind: 'commute',
          label: 'Drive to office',
          personIds: ['p1'],
          start: '09:30',
          durationMin: 50,
          mode: 'car-windows-open',
          distanceKm: 14,
          modeCanChange: true,
        }),
      ],
      home: home({ budget: 'any' }),
    },
    community: {
      kind: 'society',
      name: 'Green Valley Apartments',
      households: 200,
      adoption: 0.2,
      activities: ['walking-group', 'outdoor-event', 'sports-period'],
      usualMode: 'car-windows-open',
      switchTo: 'metro',
      tripKm: 12,
    },
  },
];
