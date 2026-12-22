import { chooseName, cleanName, defaultDragonName, NAME_MAX_LENGTH } from './naming';

describe('naming a dragon', () => {
  it('keeps the name the user typed', () => {
    expect(chooseName('  Toast ', 'Ember', [])).toBe('Toast');
    expect(cleanName('Sir   Toast')).toBe('Sir Toast');
  });

  it('uses the kind when the field is empty or only spaces', () => {
    expect(chooseName('', 'Ember', [])).toBe('Ember');
    expect(chooseName('   ', 'Moss', ['Toast', null])).toBe('Moss');
  });

  it('numbers the default name when it is taken', () => {
    expect(defaultDragonName('Ember', ['Ember'])).toBe('Ember 2');
    expect(defaultDragonName('Ember', ['ember', 'Ember 2', null])).toBe('Ember 3');
  });

  it('lets two dragons share a name the user chose', () => {
    expect(chooseName('Toast', 'Ember', ['Toast'])).toBe('Toast');
  });

  it('never goes over the longest name', () => {
    expect(cleanName('x'.repeat(50))).toHaveLength(NAME_MAX_LENGTH);
  });
});
