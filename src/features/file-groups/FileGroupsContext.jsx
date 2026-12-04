import { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { loadJson } from '../../lib/storage';
import { getCurrentWorkspaces, workspaceListStore } from '../../lib/workspaceStore';
import { FILE_STATE_ORDER } from '../../components/textarea-panel/FileStateSelector';

// User-facing name: "context sets" — saved, named context (file selections) per
// project, kept per workspace in workspaces/<id>/context-sets.json. In code they
// stay "file groups".
const FileGroupsContext = createContext(undefined);

const OLD_STORAGE_KEY = 'nevo-terminal:file-groups'; // only seeds a workspace, never written
const store = workspaceListStore('context-sets.json', 'contextSets');
const MAX_GROUPS = 100;

// Bad file entries are dropped one by one; a set is never lost for one bad entry.
export function validateGroups(groups) {
  if (!Array.isArray(groups)) return [];

  return groups
    .filter(g =>
      g &&
      typeof g.id === 'string' &&
      typeof g.name === 'string' &&
      typeof g.projectPath === 'string' &&
      Array.isArray(g.files) &&
      g.name.trim() !== ''
    )
    .map(g => ({
      ...g,
      files: g.files.filter(f =>
        f &&
        typeof f.relativePath === 'string' &&
        FILE_STATE_ORDER.includes(f.state)
      ),
    }));
}

export function FileGroupsProvider({ children }) {
  const [groups, setGroups] = useState([]);
  const loadedRef = useRef(false);

  useEffect(() => {
    store.load(() => loadJson(OLD_STORAGE_KEY, []))
      .then((loaded) => setGroups(validateGroups(loaded)))
      .catch((error) => console.warn('Failed to load context sets:', error))
      .finally(() => { loadedRef.current = true; });
  }, []);

  useEffect(() => {
    if (loadedRef.current) store.save(groups);
  }, [groups]);

  const getGroupsForProject = useCallback((projectPath) => {
    return groups.filter(g => g.projectPath === projectPath);
  }, [groups]);

  const addGroup = useCallback((name, projectPath, files) => {
    if (groups.length >= MAX_GROUPS) {
      throw new Error(`Maximum ${MAX_GROUPS} saved sets reached`);
    }

    if (!name || name.trim() === '') {
      throw new Error('Name cannot be empty');
    }

    if (!projectPath || projectPath.trim() === '') {
      throw new Error('Project path cannot be empty');
    }

    if (!files || files.length === 0) {
      throw new Error('A saved set needs at least one file');
    }

    const newGroup = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: name.trim(),
      projectPath: projectPath.trim(),
      workspaceId: getCurrentWorkspaces().activeWorkspaceId,
      files: files.map(f => ({
        relativePath: f.relativePath,
        state: f.state
      })),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setGroups(prev => [...prev, newGroup]);
    return newGroup;
  }, [groups.length]);

  const removeGroup = useCallback((id) => {
    setGroups(prev => prev.filter(g => g.id !== id));
  }, []);

  // Undo for removeGroup: puts a removed set back in creation order.
  const restoreGroup = useCallback((group) => {
    setGroups(prev => (prev.some(g => g.id === group.id)
      ? prev
      : [...prev, group].sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))));
  }, []);

  // `updates` may carry `name` and/or `files` ([{ relativePath, state }]).
  const updateGroup = useCallback((id, updates) => {
    const clean = {};
    if (typeof updates.name === 'string') {
      if (updates.name.trim() === '') throw new Error('Name cannot be empty');
      clean.name = updates.name.trim();
    }
    if (Array.isArray(updates.files)) {
      if (updates.files.length === 0) throw new Error('A saved set needs at least one file');
      clean.files = updates.files.map(f => ({ relativePath: f.relativePath, state: f.state }));
    }
    setGroups(prev =>
      prev.map(g => (g.id === id ? { ...g, ...clean, updatedAt: Date.now() } : g))
    );
  }, []);

  const value = useMemo(() => ({
    groups,
    getGroupsForProject,
    addGroup,
    removeGroup,
    restoreGroup,
    updateGroup,
  }), [groups, getGroupsForProject, addGroup, removeGroup, restoreGroup, updateGroup]);

  return <FileGroupsContext.Provider value={value}>{children}</FileGroupsContext.Provider>;
}

export function useFileGroups() {
  const context = useContext(FileGroupsContext);
  if (context === undefined) {
    throw new Error('useFileGroups must be used within a FileGroupsProvider');
  }
  return context;
}
