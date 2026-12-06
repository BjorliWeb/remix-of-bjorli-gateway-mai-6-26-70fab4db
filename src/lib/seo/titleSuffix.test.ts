import { describe, expect, it } from 'vitest';
import { MAX_TITLE_LENGTH, activitySeoTitle, eventSeoTitle } from './titleSuffix';

describe('titleSuffix', () => {
  it('gives an untranslated event name a different title per language', () => {
    expect(eventSeoTitle('no', 'Jibben Lever')).toBe('Jibben Lever – arrangement på Bjorli');
    expect(eventSeoTitle('en', 'Jibben Lever')).toBe('Jibben Lever – event at Bjorli');
  });

  it('keeps bare activity words unique across languages', () => {
    expect(activitySeoTitle('da', 'Vandring')).not.toBe(activitySeoTitle('sv', 'Vandring'));
    expect(activitySeoTitle('no', 'Familie')).not.toBe(activitySeoTitle('da', 'Familie'));
    expect(activitySeoTitle('de', 'Familie')).not.toBe(activitySeoTitle('nl', 'Familie'));
  });

  it('leaves titles that already name Bjorli or would get too long', () => {
    expect(eventSeoTitle('no', 'Quiz på Bjorli Fjellkafe')).toBe('Quiz på Bjorli Fjellkafe');
    const long = 'Barnas skidag hos DNT i vinterferien med mye moro i bakken';
    expect(eventSeoTitle('no', long)).toBe(long);
    expect(activitySeoTitle('nl', 'Met de trein de bergen in').length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
  });
});
