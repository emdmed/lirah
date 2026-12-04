import { it, expect } from 'vitest';
import { validateGroups } from './FileGroupsContext.jsx';

it('a set with one invalid entry keeps its other files', () => {
  const set = { id: 's', name: 'n', projectPath: '/p', files: [
    { relativePath: 'a.js', state: 'modify' },
    { relativePath: 'b.js', state: 'bogus' },
    null,
    { relativePath: 'c.js', state: 'use-as-example' },
  ] };
  expect(validateGroups([set])).toEqual([{ ...set, files: [
    { relativePath: 'a.js', state: 'modify' },
    { relativePath: 'c.js', state: 'use-as-example' },
  ] }]);
});
