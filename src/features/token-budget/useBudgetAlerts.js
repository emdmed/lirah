import { useEffect } from 'react';
import { useToast } from '../toast';
import { useTokenBudget } from './TokenBudgetContext';

// Budget alerts go to the message line: one toast per level per project,
// fired by the active tab only, held until dismissed. Dismissing (or
// following the `budget` action) silences that level for today.
const LEVELS = {
  warning: { at: 80, type: 'warning', message: (k, p) => `${k} token budget at ${p}%` },
  critical: { at: 95, type: 'error', message: (k, p) => `${k} token budget at ${p}%. Sending is paused` },
};

export function useBudgetAlerts({ projectPath, isActive, onOpenBudget }) {
  const { checkBudgetStatus, shouldShowAlert, dismissAlert } = useTokenBudget();
  const toast = useToast();

  const { status, percentage, kind } = projectPath ? checkBudgetStatus(projectPath) : {};
  const level = LEVELS[status];
  // Alert keys stay daily80/daily95 for the daily limit; weekly gets its own.
  const alert = level && `${kind}${level.at}`;
  const show = !!(isActive && level && shouldShowAlert(projectPath, alert));

  useEffect(() => {
    if (!show) return;
    toast.toast(level.message(kind === 'weekly' ? 'Weekly' : 'Daily', Math.round(percentage)), {
      type: level.type,
      duration: 0,
      dedupeKey: `budget:${projectPath}:${alert}`,
      action: { label: 'budget', onClick: onOpenBudget },
      onDismiss: () => dismissAlert(projectPath, alert),
    });
    // Fire once when the level is reached; dedupeKey covers re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, level, alert, projectPath]);
}

// Renders nothing; lets a tab run the hook inside its TokenBudgetProvider.
export function BudgetAlerts(props) {
  useBudgetAlerts(props);
  return null;
}
