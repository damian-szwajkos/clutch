import { cleanFocusType, FOCUS_TYPE_MAX_LENGTH, focusTypeFromInput, ownFocusTypes, parseFocusTypes } from './focusTypes';

const labels = { anything: 'Anything', work: 'Work', study: 'Study', reading: 'Reading', chores: 'Chores' };
const pick = (input: string, own: string[] = []) => focusTypeFromInput(input, own, labels);

describe('own focus types', () => {
  it('cleans what was typed', () => {
    expect(cleanFocusType('  Side   project ')).toBe('Side project');
    expect(cleanFocusType('x'.repeat(50))).toHaveLength(FOCUS_TYPE_MAX_LENGTH);
  });

  it('makes a new type', () => expect(pick(' Guitar ')).toEqual({ type: 'Guitar', isNew: true }));

  it('finds a type that is already there, whatever the capitals', () => {
    expect(pick('READING')).toEqual({ type: 'reading', isNew: false });
    expect(pick('żagle', ['Żagle'])).toEqual({ type: 'Żagle', isNew: false });
  });

  it('ignores an empty field', () => expect(pick('   ')).toBeNull());

  it('lists each own type once, also one only a dragon still has', () => {
    expect(ownFocusTypes(['Guitar', 'guitar', 'work'], [null, 'study', 'Gym', 'Guitar'])).toEqual(['Guitar', 'Gym']);
  });

  it('reads the saved list, and survives a broken one', () => {
    expect(parseFocusTypes('["Guitar",3,""]')).toEqual(['Guitar']);
    for (const text of [null, 'oops', '{}']) expect(parseFocusTypes(text)).toEqual([]);
  });
});
