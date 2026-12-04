import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { usePageVisible } from '../../hooks/usePageVisible';
import { useTokenUsageStore } from './tokenUsageStore';

const STATS_REFRESH_MS = 60_000;

// terminalSessionId lets the backend read the session of the `claude` process
// running in this tab's PTY; without it usage falls back to the project's
// most recently written session.
//
// Usage goes into a store (read it with useTokenUsageValue), not state, so a
// poll re-renders only the components showing it, not the caller.
export function useTokenUsage(projectPath, terminalSessionId, enabled = true) {
  const pageVisible = usePageVisible();
  const tokenUsageStore = useTokenUsageStore();
  const setTokenUsage = tokenUsageStore.set;
  const [projectStats, setProjectStats] = useState(null);
  const lastUsageRef = useRef(null);
  const checkIntervalRef = useRef(null);
  const lastStatsAtRef = useRef(0);
  const statsProjectRef = useRef(null);

  const fetchProjectStats = useCallback(async () => {
    if (!projectPath || !enabled) return;

    try {
      lastStatsAtRef.current = Date.now();
      const stats = await invoke('get_project_stats', { projectPath });
      setProjectStats(stats);
    } catch (error) {
      console.error('Failed to fetch project stats:', error);
    }
  }, [projectPath, enabled]);

  const checkUsage = useCallback(async () => {
    if (!projectPath || !enabled) return;

    try {
      const usage = await invoke('get_session_token_usage', { projectPath, terminalSessionId: terminalSessionId ?? null });

      const usageKey = `${usage.session_id}-${usage.session_file}-${usage.input_tokens}-${usage.output_tokens}-${usage.context_tokens}`;
      if (usageKey !== lastUsageRef.current) {
        lastUsageRef.current = usageKey;
        setTokenUsage(usage);
        // Budget limits read the project's day and week from these stats.
        // shortcut: refetches whole-project stats at most once a minute; tighten when stats are cheap.
        if (Date.now() - lastStatsAtRef.current > STATS_REFRESH_MS) fetchProjectStats();
      }
    } catch (error) {
    }
  }, [projectPath, terminalSessionId, enabled, setTokenUsage, fetchProjectStats]);

  // Drop the previous project's/terminal's numbers instead of showing them
  // until the next poll lands.
  useEffect(() => {
    lastUsageRef.current = null;
    setTokenUsage(null);
  }, [projectPath, terminalSessionId, setTokenUsage]);

  // Fetch full project stats once per project; toggling enabled doesn't
  // reparse history, refreshProjectStats does.
  useEffect(() => {
    if (!enabled || !projectPath || statsProjectRef.current === projectPath) return;
    statsProjectRef.current = projectPath;
    fetchProjectStats();
  }, [projectPath, enabled, fetchProjectStats]);

  // Poll lightweight session usage while enabled and the window is visible
  useEffect(() => {
    if (!enabled || !projectPath || !pageVisible) return;

    // Delay first session poll to avoid overlapping with fetchProjectStats on startup
    const initialTimeout = setTimeout(() => {
      checkUsage();
      checkIntervalRef.current = setInterval(checkUsage, 5000);
    }, 2000);

    return () => {
      clearTimeout(initialTimeout);
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
        checkIntervalRef.current = null;
      }
    };
  }, [projectPath, enabled, pageVisible, checkUsage]);

  const refreshProjectStats = useCallback(() => {
    fetchProjectStats();
  }, [fetchProjectStats]);

  return useMemo(
    () => ({ tokenUsageStore, projectStats, refreshProjectStats }),
    [tokenUsageStore, projectStats, refreshProjectStats],
  );
}
