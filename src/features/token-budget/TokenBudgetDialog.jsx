import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogField, DialogFacts } from '@/components/ui/dialog';
import { Meter } from '@/components/instrument/Meter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useTokenBudget } from './TokenBudgetContext';
import { Fig14Budget } from './Fig14Budget';

export function TokenBudgetDialog({ open, onOpenChange, projectPath }) {
  const { getBudget, setBudget, removeBudget, currentUsage, resetAlerts, projectStats, projectUsage } = useTokenBudget();

  const [dailyLimit, setDailyLimit] = useState('');
  const [weeklyLimit, setWeeklyLimit] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && projectPath) {
      const budget = getBudget(projectPath);
      setDailyLimit(budget?.dailyLimit?.toString() || '');
      setWeeklyLimit(budget?.weeklyLimit?.toString() || '');
      setError('');
    }
  }, [open, projectPath, getBudget]);

  const validate = () => {
    const daily = parseInt(dailyLimit);
    const weekly = parseInt(weeklyLimit);

    if (dailyLimit && (isNaN(daily) || daily < 1000)) {
      return 'Daily limit must be at least 1,000 tokens';
    }
    if (weeklyLimit && (isNaN(weekly) || weekly < 1000)) {
      return 'Weekly limit must be at least 1,000 tokens';
    }
    if (daily > 10_000_000 || weekly > 10_000_000) {
      return 'Limits cannot exceed 10,000,000 tokens';
    }
    if (dailyLimit && weeklyLimit && daily >= weekly) {
      return 'Daily limit must be less than weekly limit';
    }
    return '';
  };

  const handleSave = () => {
    const err = validate();
    if (err) { setError(err); return; }

    const daily = dailyLimit ? parseInt(dailyLimit) : null;
    const weekly = weeklyLimit ? parseInt(weeklyLimit) : null;

    if (!daily && !weekly) {
      removeBudget(projectPath);
    } else {
      setBudget(projectPath, daily, weekly);
    }
    onOpenChange(false);
  };

  const handleReset = () => {
    resetAlerts(projectPath);
  };

  const cost = currentUsage.cost < 0.01 ? '<$0.01' : `$${currentUsage.cost.toFixed(2)}`;

  const limitField = (id, label, value, setValue, placeholder, kind, used = kind === 'daily' ? projectUsage.day : projectUsage.week) => (
    <DialogField label={label} htmlFor={id}>
      <Input
        id={id}
        type="number"
        placeholder={placeholder}
        value={value}
        onChange={(e) => { setValue(e.target.value); setError(''); }}
        min={1000}
        max={10000000}
        className="text-xs tabular-nums"
      />
      {value && parseInt(value) > 0 && (
        <Fig14Budget
          kind={kind}
          limit={parseInt(value)}
          used={used}
          rows={projectStats?.daily_activity}
          fallback={<Meter value={used} max={parseInt(value)} size="lg" label={`${label} used`} />}
        />
      )}
    </DialogField>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="sm"
        fig="14"
        keys={['^', '⇧', 'B']}
        escLabel="cancel"
      >
        <DialogHeader>
          <DialogTitle>Token budget</DialogTitle>
          <DialogDescription className="text-xs">
            Cap the tokens this project spends per day and week.
          </DialogDescription>
        </DialogHeader>

        <DialogFacts
          facts={[
            { label: 'Project', value: projectPath || 'No project' },
            { label: 'This session', value: `${currentUsage.total.toLocaleString()} tokens` },
            { label: 'Cost', value: cost },
          ]}
        />

        <div className="flex flex-col gap-4">
          {limitField('budget-daily', 'Daily limit', dailyLimit, setDailyLimit, 'e.g. 100000', 'daily')}
          {limitField('budget-weekly', 'Weekly limit', weeklyLimit, setWeeklyLimit, 'e.g. 500000', 'weekly')}
          <p className="text-xs text-muted-foreground">
            Leave both empty to remove the budget.
          </p>
          {error && <p className="text-xs text-[var(--ins-fault)]" role="alert">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={handleReset} className="sm:mr-auto">
            Reset alerts
          </Button>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
