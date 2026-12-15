import { describe, expect, it } from 'vitest';
import { classifyFoodError, foodErrorMessage, type FoodAction, type FoodErrorKind } from './editorErrors';

describe('food editor error classification', () => {
  it.each([
    [{ message: 'JWT expired', code: 'PGRST301' }, 'session'],
    [{ message: 'food_access_denied', code: '42501' }, 'access'],
    [{ message: 'edit_conflict', code: 'P0002' }, 'conflict'],
    [{ message: 'invalid_food_draft', code: 'P0001' }, 'invalid'],
    [{ message: 'unknown_food_media', code: 'P0001' }, 'invalid'],
    [{ message: 'unknown_food_venue', code: 'P0001' }, 'unknown_venue'],
    [{ message: 'invalid_base_revision', code: 'P0001' }, 'invalid_revision'],
    [{ message: 'invalid_rollback_source', code: 'P0001' }, 'invalid_revision'],
    [{ message: 'missing_food_source', code: 'P0001' }, 'missing_source'],
    [{ message: 'publish_in_progress', code: 'P0001' }, 'busy'],
    [{ message: 'TypeError: Failed to fetch' }, 'network'],
    [{ message: 'duplicate key value violates unique constraint "x"', code: '23505' }, 'technical'],
    [null, 'technical'],
  ])('%j → %s', (error, kind) => {
    expect(classifyFoodError(error)).toBe(kind);
  });
});

describe('food editor error messages', () => {
  const kinds: FoodErrorKind[] = ['session', 'forbidden', 'conflict', 'invalid', 'unknown_venue', 'invalid_revision', 'missing_source', 'busy', 'network', 'technical'];
  const actions: FoodAction[] = ['save', 'publish', 'discard', 'rollback'];
  it('never leak internal error names, SQL or codes', () => {
    for (const kind of kinds) for (const action of actions) {
      const { title, description } = foodErrorMessage(kind, action);
      const text = `${title} ${description}`;
      expect(text).not.toMatch(/food_|_venue|_revision|P000|42501|PGRST|SQL|exception|undefined/i);
      expect(title.length).toBeGreaterThan(5);
    }
  });
  it('always say whether the work is kept when saving fails', () => {
    for (const kind of kinds) expect(foodErrorMessage(kind, 'save').description).toMatch(/står fortsatt i skjemaet/);
  });
  it('gives every kind its own explanation', () => {
    const titles = new Set(kinds.map((kind) => foodErrorMessage(kind, 'save').title));
    expect(titles.size).toBe(kinds.length);
  });
});
