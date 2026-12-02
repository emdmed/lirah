import { useState, useEffect, useRef } from 'react';
import { Input } from '../../components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogEmpty, DialogTitle } from '../../components/ui/dialog';
import { PickerRow, OpenTabTag, tildePath, useOpenTabsByPath } from '../../components/ui/picker';
import { ProjectDetails } from '../tabs/ProjectDetails';
import { useBookmarks } from './BookmarksContext';

export function BookmarksPalette({ open, onOpenChange, onNavigate }) {
  const { bookmarks } = useBookmarks();
  const openTabs = useOpenTabsByPath();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const searchInputRef = useRef(null);
  const selectedItemRef = useRef(null);

  // Filter bookmarks based on search query
  const filteredBookmarks = bookmarks.filter(bookmark => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      bookmark.name.toLowerCase().includes(query) ||
      bookmark.path.toLowerCase().includes(query)
    );
  });

  // Reset search and selection when the palette opens
  useEffect(() => {
    if (open) {
      setSearchQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  // Reset selection when filtered results change
  useEffect(() => {
    if (selectedIndex >= filteredBookmarks.length) {
      setSelectedIndex(Math.max(0, filteredBookmarks.length - 1));
    }
  }, [filteredBookmarks.length, selectedIndex]);

  // Scroll selected item into view
  useEffect(() => {
    if (selectedItemRef.current) {
      selectedItemRef.current.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth'
      });
    }
  }, [selectedIndex]);

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => Math.min(prev + 1, filteredBookmarks.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredBookmarks[selectedIndex]) {
        handleSelectBookmark(filteredBookmarks[selectedIndex]);
      }
    }
  };

  const handleSelectBookmark = (bookmark) => {
    if (onNavigate) {
      onNavigate(bookmark);
    }
    onOpenChange(false);
  };

  const current = filteredBookmarks[selectedIndex];
  const count = filteredBookmarks.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="lg"
        keys={['^', 'P']}
        status={current ? `${selectedIndex + 1} of ${count} · starred` : `${count} starred`}
        hints={[{ keys: ['↑', '↓'], label: 'move' }, { keys: ['↵'], label: 'open' }]}
        onKeyDown={handleKeyDown}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          searchInputRef.current?.focus();
        }}
      >
        <DialogTitle>Starred projects</DialogTitle>
        <DialogDescription className="sr-only">Jump to a starred project.</DialogDescription>

        {/* The list, then what Lirah knows about the row under the cursor. */}
        <div className="@container">
        <div className="grid grid-cols-1 gap-x-5 @[560px]:grid-cols-[minmax(0,1fr)_232px]">
        <div className="flex min-w-0 flex-col gap-4">
        <Input
          ref={searchInputRef}
          type="text"
          placeholder="Filter starred projects…"
          aria-label="Filter starred projects"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        <div className="-mx-2 max-h-[320px] overflow-y-auto" role="listbox" aria-label="Starred projects">
          {filteredBookmarks.length === 0 ? (
            <div className="px-2">
              {bookmarks.length === 0 ? (
                <DialogEmpty>None yet. Open a project, then use the star button in the files pane header and choose Star this project.</DialogEmpty>
              ) : (
                <DialogEmpty>No starred project matches “{searchQuery.trim()}”.</DialogEmpty>
              )}
            </div>
          ) : (
            filteredBookmarks.map((bookmark, index) => (
              <PickerRow
                key={bookmark.id}
                ref={index === selectedIndex ? selectedItemRef : null}
                selected={index === selectedIndex}
                glyph="★"
                name={bookmark.name}
                path={tildePath(bookmark.path)}
                tag={<OpenTabTag tab={openTabs.get(bookmark.path)} />}
                onClick={() => handleSelectBookmark(bookmark)}
                onMouseMove={() => setSelectedIndex(index)}
              />
            ))
          )}
        </div>

        </div>
        <ProjectDetails
          className="hidden border-l border-[var(--ins-edge)] pl-5 @[560px]:flex"
          name={current?.name}
          path={current?.path}
          tab={current && openTabs.get(current.path)}
        />
        </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
