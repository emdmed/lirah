import { useState } from 'react';
import { FloatPane } from '@/components/ui/float-pane';
import { PickerRow } from '@/components/ui/picker';
import { matchSkills } from './skills';

const NONE = [];

/**
 * Slash-command hints for the prompt box: while its text is a command name
 * being typed (`/impecc`), the matching commands float above it.
 * `onKeyDown` returns true when it took the key; `picker` is the list, or null.
 */
export function useSkillHints({ value, projectPath, enabled, onChange }) {
  const [at, setAt] = useState({ value: null, index: 0 }); // the selection, for one text
  const [closedFor, setClosedFor] = useState(null);
  const typed = enabled && projectPath && closedFor !== value ? /^\/([\w:.-]*)$/.exec(value ?? '')?.[1] : undefined;
  const found = typed === undefined ? NONE : matchSkills(projectPath, typed);
  // Nothing to hint once the name is whole.
  const matches = found.length === 1 && found[0].name === typed ? NONE : found;
  const index = at.value === value ? Math.min(at.index, matches.length - 1) : 0;
  const pick = (skill) => onChange(`/${skill.name} `);

  const onKeyDown = (e) => {
    if (!matches.length) return false;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') setAt({ value, index: (index + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length });
    else if (e.key === 'Tab' || (e.key === 'Enter' && !e.ctrlKey)) pick(matches[index]);
    else if (e.key === 'Escape') setClosedFor(value);
    else return false;
    e.preventDefault();
    return true;
  };

  const picker = matches.length > 0 && (
    <FloatPane
      title="commands"
      status={`${matches.length} found`}
      hints={[
        { keys: ['↑', '↓'], label: 'move' },
        { keys: ['tab'], label: 'complete' },
        { keys: ['esc'], label: 'close' },
      ]}
      className="absolute left-0 right-0 z-50 px-1"
      style={{ bottom: '100%', marginBottom: '4px' }}
    >
      <div className="pt-1" role="listbox" aria-label="Commands">
        {matches.map((skill, i) => (
          <PickerRow
            key={skill.name}
            selected={i === index}
            tabIndex={-1}
            glyph="/"
            name={skill.name}
            path={skill.description}
            // Keep the prompt focused: the click picks, the prompt keeps typing.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(skill)}
            className="text-xs"
          />
        ))}
      </div>
    </FloatPane>
  );

  return { onKeyDown, picker: picker || null };
}
