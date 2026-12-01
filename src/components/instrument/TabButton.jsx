import { cn } from '@/lib/utils';
import { Lamp } from './Lamp';

// A section tab, a notch in the pane's frame line (PaneLegend `sections`):
// the chosen one is set as the pane's name. Counts stay quiet unless toned
// (waiting tabs); `flag` adds a warn mark. In a narrow pane the others show
// their `icon` (their initial without one); the title and aria-label keep the
// name and count.
export function TabButton({ active, onClick, label, icon: Icon, count, lamp = false, countTone, flag, controls = 'workspace-section', scope, hint = '[ ] to switch sections' }) {
  return (
    <button
      onClick={onClick}
      role="tab"
      aria-selected={active}
      aria-controls={controls}
      aria-label={count > 0 ? `${label} ${count}` : label}
      title={`${flag ? `${flag} · ` : ''}${label}${count > 0 ? ` ${count}` : ''}${scope ? ` · ${scope}` : ''} · ${hint}`}
      className="ins-legend ins-tab flex items-center cursor-pointer"
    >
      {lamp && <Lamp state="on" />}
      {Icon && <Icon size={12} className="ins-tab-icon" />}
      {Icon ? <span className="ins-tab-rest">{label}</span> : <span>{label[0]}<span className="ins-tab-rest">{label.slice(1)}</span></span>}
      {count > 0 && (
        <span className={cn('ins-tab-count tabular-nums', countTone || 'text-muted-foreground')}>{count}</span>
      )}
      {flag && (
        <span aria-label={flag} className="ins-tab-flag" />
      )}
    </button>
  );
}
