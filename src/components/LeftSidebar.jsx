import { FileTree } from "./file-tree/file-tree";
import { SidebarHeader } from "./SidebarHeader";
import { FlatViewMenu } from "./FlatViewMenu";
import { SidebarFileSelection } from "../features/file-groups";
import { useFileSelection } from "../features/file-groups";
import { usePinnedFiles } from "../features/pinned-files";
import { useMemo, useCallback, useState, memo } from "react";
import { Scanner } from "./instrument/Scanner";
import { Position } from "./instrument/Position";
import { PaneLegend, stepSection } from "./instrument/PaneLegend";
import { useRowCursor } from "../hooks/useRowCursor";
import { useSetting } from "../features/settings/settingsStore";
import { TabButton } from "./instrument/TabButton";
import { ChevronLeft, ChevronRight, CollapseAll, Features, Files, Folder, Terminal } from "@/components/icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuShortcut, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { PanelButton } from "./instrument/PanelButton";
import { Keycap } from "./instrument/Keycap";
import { MasterStrip } from "../features/tabs/MasterStrip";
import { TabsSummaryPane } from "../features/tabs/TabsSummaryPane";
import { useTabManager } from "../features/tabs/TabContext";
import { useAttentionQueue } from "../features/tabs/useAgentAttention";
import { FeaturesPane } from "../features/feature-map/FeaturesPane";
import { useFeatureMap } from "../features/feature-map/useFeatureMap";
import { useDialog } from "../features/dialogs/DialogProvider";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
} from "@/components/ui/sidebar";

// Memoized: the tab re-renders for its prompt, branch, cwd, at-mention and
// secondary-terminal state, none of which the sidebar shows. Every prop it
// takes is stable at its source (the hook objects are memoized there, the
// handlers are useCallbacks in ProjectTab).
const SECTIONS = ['tabs', 'files', 'features'];

// Its own component so tab-manager updates re-render the legend, not the tree.
function SectionsLegend({ section, onSection, note, onFold }) {
  const { workspaceTabs } = useTabManager();
  const waiting = useAttentionQueue(workspaceTabs).length;
  return (
    <PaneLegend
      index={1}
      sectionsLabel="Files pane sections"
      sections={
        <>
          <TabButton active={section === 'tabs'} onClick={() => onSection('tabs')} label="tabs" icon={Terminal} count={waiting} countTone="text-[var(--ins-warn)]" controls="files-section" hint="The workspace's tabs (:tabs)" />
          <TabButton active={section === 'files'} onClick={() => onSection('files')} label="files" icon={Folder} controls="files-section" hint="The project's files" />
          <TabButton active={section === 'features'} onClick={() => onSection('features')} label="features" icon={Features} controls="files-section" hint="The project's feature map" />
        </>
      }
      note={note}
      trailing={onFold && <PanelButton icon={ChevronLeft} onClick={onFold} title="Collapse pane" aria-label="Collapse pane" />}
    />
  );
}

function TabsSection({ live }) {
  const dialog = useDialog();
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col pb-1.5">
      <MasterStrip />
      <TabsSummaryPane live={live} onNewTab={() => dialog.open('newTab', {}, null)} />
    </div>
  );
}

function FeaturesSection({ projectPath }) {
  const fm = useFeatureMap(projectPath);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col pb-1.5">
      <FeaturesPane projectPath={projectPath} fm={fm} />
    </div>
  );
}

/** The folded files pane: its expand key sits where the header's collapse key was. */
export function LeftSidebarRail({ onUnfold }) {
  return (
    <div data-pane="1" className="relative flex flex-col items-center pt-9 my-1.5 mr-1 shrink-0 w-7 bg-[var(--ins-panel)]">
      {/* 8px: level with the header's collapse key (header: 34px, 7px under the pane top; this rail starts 6px lower). */}
      <PanelButton icon={ChevronRight} onClick={onUnfold} title="Expand pane" aria-label="Expand pane" className="absolute top-[8px] left-1/2 -translate-x-1/2" />
      <Keycap size="sm">1</Keycap>
    </div>
  );
}

export const LeftSidebar = memo(function LeftSidebar({
  sidebar,
  projectPath,
  search,
  searchInputRef,
  onSearchChange,
  treeView,
  typeChecker,
  fileSymbols,
  viewMode,
  currentPath,
  featureMarks,
  folders,
  fileWatchingEnabled,
  isTextareaPanelOpen,
  onNavigateParent,
  onFolderClick,
  onAddBookmark,
  onNavigateBookmark,
  hasTerminalSession,
  onViewDiff,
  onViewMarkdown,
  onGitChanges,
  keepFilesAfterSend,
  onToggleKeepFiles,
  isActive = true,
  onFold,
}) {
  const {
    selectedFiles, toggleFileSelection, filesWithRelativePaths,
    fileStates, setFileState, removeFileFromSelection, clearFileSelection,
  } = useFileSelection();

  const { getPinnedPaths, togglePin } = usePinnedFiles();
  const pinnedPaths = useMemo(() => getPinnedPaths(), [getPinnedPaths]);
  const pinnedFiles = useMemo(() => new Set(pinnedPaths), [pinnedPaths]);
  const handleTogglePin = useCallback((path) => togglePin(path), [togglePin]);

  // Destructure only needed fields from grouped props (fix #2: explicit dependencies)
  const { sidebarWidth, sidebarRef, isResizing, handleResizeStart } = sidebar;
  const { searchQuery, handleSearchClear } = search;
  const { showGitChangesOnly, handleToggleGitFilter, showMarkdownOnly, handleToggleMarkdownFilter, treeLoading, treeTruncated, treeData, displayedTreeData, expandedFolders, toggleFolder, collapseAllFolders, loadTreeData } = treeView;
  const { typeCheckResults, checkingFiles, successfulChecks, checkFileTypes } = typeChecker;
  const { fileSymbols: symbols, getSymbolCount, getLineCount, getViewModeLabel, getLevelTokens, setFileViewMode, VIEW_MODES } = fileSymbols;

  // Shared by every tab, so switching tabs never flips the pane.
  // Features is the files section's other panel in the settings.
  const [sidebarSection, setSidebarSection] = useSetting('sidebarSection');
  const [filesPanel, setFilesPanel] = useSetting('filesPanel');
  const section = sidebarSection === 'tabs' ? 'tabs' : filesPanel === 'features' ? 'features' : 'files';
  const setSection = useCallback((next) => {
    setSidebarSection(next === 'tabs' ? 'tabs' : 'files');
    if (next !== 'tabs') setFilesPanel(next === 'features' ? 'features' : 'tree');
  }, [setSidebarSection, setFilesPanel]);
  const showTree = section === 'files';

  // md and git counts for the header keys, reported by the tree.
  const [filterCounts, setFilterCounts] = useState(null);

  // While md or git filtering is on, the legend reads `N of M`.
  const filtering = viewMode === 'tree' && (showMarkdownOnly || showGitChangesOnly);

  // Where the tree's right-click menu opens; null while closed.
  const [treeMenuAt, setTreeMenuAt] = useState(null);

  const focusSearch = useCallback(() => searchInputRef?.current?.focus(), [searchInputRef]);
  const { containerRef: rowsRef, registerList, onKeyDown: onRowsKeyDown, onBlur: onRowsBlur, cursorIndex, rowCount } =
    useRowCursor({
      onSearch: focusSearch,
      onParent: viewMode === 'flat' ? onNavigateParent : undefined,
      onCollapseAll: viewMode === 'tree' ? collapseAllFolders : undefined,
    });

  return (
    <>
      <Sidebar ref={sidebarRef} collapsible="none" className="tui-pane bg-transparent m-0 px-1 pt-[7px] pb-3 shrink-0 overflow-hidden h-full flex flex-col" data-pane="1" data-title={`[1] ${section}`} data-legend style={{ width: sidebarWidth }}
        onKeyDown={(e) => {
          if (e.target.closest('input, textarea, [contenteditable="true"], [role="dialog"]')) return;
          if (!stepSection(e, SECTIONS, section, setSection)) return;
          // The focused row leaves with its section; the chosen tab keeps the keys in the pane.
          const pane = e.currentTarget;
          requestAnimationFrame(() => pane.querySelector('[role="tab"][aria-selected="true"]')?.focus());
        }}
      >
        <SectionsLegend
          section={section}
          onSection={setSection}
          note={
            !showTree ? null
            : cursorIndex != null && rowCount > 0 ? <Position index={cursorIndex} count={rowCount} width={48} />
            : filtering && filterCounts?.total != null ? <span className="tabular-nums">{rowCount} <span className="text-faint">of {filterCounts.total}</span></span>
            : rowCount
          }
          onFold={onFold}
        />
        <SidebarContent id="files-section" role="tabpanel" aria-label={section} className="flex flex-col flex-1 min-h-0">
          {/* Features follow the active tab, so hidden tabs don't mount them. The
              tabs pane stays mounted, idle: a tab comes back with its rows drawn,
              not with an empty pane that fills in a few frames later. */}
          {section === 'tabs' ? <TabsSection live={isActive} />
          : section === 'features' ? (isActive && <FeaturesSection projectPath={projectPath} />)
          : <>
          <SidebarHeader
            onNavigateParent={viewMode === 'flat' ? onNavigateParent : undefined}
            currentPath={currentPath}
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            onSearchClear={handleSearchClear}
            showSearch={viewMode === 'tree'}
            searchInputRef={searchInputRef}
            onSyncTree={loadTreeData}
            treeLoading={treeLoading}
            showGitChangesOnly={showGitChangesOnly}
            onToggleGitFilter={handleToggleGitFilter}
            showMarkdownOnly={showMarkdownOnly}
            onToggleMarkdownFilter={handleToggleMarkdownFilter}
            fileWatchingEnabled={fileWatchingEnabled}
            mdCount={filterCounts?.md}
            gitCount={filterCounts?.git}
            onAddBookmark={onAddBookmark}
            onNavigateBookmark={onNavigateBookmark}
            hasTerminalSession={hasTerminalSession}
          />
          <SidebarGroup className="flex flex-col flex-1 min-h-0 pt-0">
            <SidebarGroupContent
              ref={rowsRef}
              tabIndex={0}
              data-pane-focus
              onKeyDown={onRowsKeyDown}
              onBlur={onRowsBlur}
              onContextMenu={viewMode === 'tree' ? (e) => {
                e.preventDefault();
                setTreeMenuAt({ left: e.clientX, top: e.clientY });
              } : undefined}
              className="px-1 pt-1.5 pb-1 overflow-y-auto flex-1 min-h-0 outline-none focus-visible:outline-none"
            >
              {viewMode === 'flat' ? (
                <FlatViewMenu folders={folders} currentPath={currentPath} onFolderClick={onFolderClick} cursorIndex={cursorIndex} registerList={registerList} />
              ) : (
                treeLoading ? (
                  <div className="p-4 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <Scanner size="lg" />
                      <div className="text-sm opacity-60 font-mono">Loading directory tree...</div>
                    </div>
                  </div>
                ) : (
                  <FileTree
                    nodes={displayedTreeData}
                    allNodes={treeData}
                    searchQuery={searchQuery}
                    expandedFolders={expandedFolders}
                    currentPath={currentPath}
                    featureMarks={featureMarks}
                    showGitChangesOnly={showGitChangesOnly}
                    showMarkdownOnly={showMarkdownOnly}
                    onToggle={toggleFolder}
                    onViewDiff={onViewDiff}
                    onViewMarkdown={onViewMarkdown}
                    selectedFiles={selectedFiles}
                    onToggleFileSelection={toggleFileSelection}
                    pinnedFiles={pinnedFiles}
                    pinnedPaths={pinnedPaths}
                    onTogglePin={handleTogglePin}
                    isTextareaPanelOpen={isTextareaPanelOpen}
                    typeCheckResults={typeCheckResults}
                    checkingFiles={checkingFiles}
                    successfulChecks={successfulChecks}
                    onCheckFileTypes={checkFileTypes}
                    fileWatchingEnabled={fileWatchingEnabled}
                    onGitChanges={onGitChanges}
                    onClearSearch={handleSearchClear}
                    onToggleGitFilter={handleToggleGitFilter}
                    onToggleMarkdownFilter={handleToggleMarkdownFilter}
                    truncated={treeTruncated}
                    scrollRef={rowsRef}
                    cursorIndex={cursorIndex}
                    registerList={registerList}
                    isActive={isActive}
                    onFilterCounts={setFilterCounts}
                  />
                )
              )}
            </SidebarGroupContent>
          </SidebarGroup>
          {/* The tree's right-click menu: the trigger is a point at the pointer. */}
          <DropdownMenu open={treeMenuAt != null} onOpenChange={(open) => { if (!open) setTreeMenuAt(null); }}>
            <DropdownMenuTrigger asChild>
              <span aria-hidden className="fixed size-0" style={treeMenuAt ?? undefined} />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              sideOffset={0}
              onCloseAutoFocus={(e) => { e.preventDefault(); rowsRef.current?.focus(); }}
            >
              <DropdownMenuItem onSelect={collapseAllFolders} className="cursor-pointer text-xs">
                <CollapseAll size={12} />
                Collapse all folders
                <DropdownMenuShortcut keys={['X']} />
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          </>}

          {selectedFiles.size > 0 && (
            <SidebarFileSelection
              filesWithRelativePaths={filesWithRelativePaths}
              fileStates={fileStates}
              onSetFileState={setFileState}
              onRemoveFile={removeFileFromSelection}
              onClearAllFiles={clearFileSelection}
              getSymbolCount={getSymbolCount}
              getLineCount={getLineCount}
              getViewModeLabel={getViewModeLabel}
              getLevelTokens={getLevelTokens}
              setFileViewMode={setFileViewMode}
              fileSymbols={symbols}
              VIEW_MODES={VIEW_MODES}
              keepFilesAfterSend={keepFilesAfterSend}
              onToggleKeepFiles={onToggleKeepFiles}
              pinnedFiles={pinnedFiles}
              onTogglePin={handleTogglePin}
            />
          )}
        </SidebarContent>
      </Sidebar>
      <div
        className={`group/resize relative w-1 cursor-col-resize z-50 shrink-0 after:absolute after:inset-y-0 after:-inset-x-1 before:absolute before:inset-y-1.5 before:left-1/2 before:w-px before:-ml-px before:transition-colors hover:before:bg-[var(--ins-edge-strong)] ${isResizing ? 'before:bg-[var(--ins-lamp)]' : ''}`}
        onMouseDown={handleResizeStart}
      />
    </>
  );
});
