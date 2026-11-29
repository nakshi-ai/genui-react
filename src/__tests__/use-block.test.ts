import { describe, expect, test } from 'bun:test';
import { stillDrawn, type Drawn } from '../use-block';

describe('the drawing a block keeps between tokens', () => {
  const last: Drawn<{ type: string; data: unknown }> = {
    type: 'steps',
    body: 'steps(steps: [{title: "Grind"}',
    block: { type: 'steps', data: { steps: [{ title: 'Grind' }] } },
  };

  test('is kept while the same block goes on', () => {
    expect(stillDrawn(last, 'steps', 'steps(steps: [{title: "Grind"}, {ti')).toBe(last.block);
    expect(stillDrawn(last, 'steps', last.body)).toBe(last.block);
  });

  test('is dropped when the place holds another type, so a view never gets another block\'s data', () => {
    // A chart is drawn whole, so it has no partial of its own to replace the old steps.
    expect(stillDrawn(last, 'chart', 'chart(kind: "line", labels: ["a"')).toBeNull();
  });

  test('is dropped for another block of the same type: a new reply in the same place', () => {
    expect(stillDrawn(last, 'steps', 'steps(title: "Other", steps: [')).toBeNull();
    expect(stillDrawn(last, 'steps', '')).toBeNull();
  });

  test('is nothing before anything was drawn', () => {
    expect(stillDrawn(null, 'steps', 'steps(')).toBeNull();
  });
});
