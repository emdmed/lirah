import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ThemeProvider } from "./contexts/ThemeContext";
import { WatcherProvider } from "./features/watcher";
import { BookmarksProvider } from "./features/bookmarks";
import { PromptTemplatesProvider } from "./features/templates";
import { FileGroupsProvider } from "./features/file-groups";
import { PinnedFilesProvider } from "./features/pinned-files";
import { AgentJobsProvider } from "./features/agent-jobs/AgentJobsContext";
import { TabProvider } from "./features/tabs";
import { PlansProvider } from "./features/plans/PlansContext";
import { TasksProvider } from "./features/tasks/TasksContext";
import { ToastProvider } from "./features/toast";
import { TitleTooltips } from "./components/TitleTooltips";
import { DialogProvider } from "./features/dialogs/DialogProvider";
import { lazyNamed } from "./lib/lazyNamed";
import "./index.css";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { perfMark } from "./lib/perf";
import { initSettings } from "./features/settings/settingsStore";
import { initWorkspaces } from "./lib/workspaceStore";
import { runMigrations } from "./lib/migrations";
import { initOmarchyTheme } from "./themes/omarchy";

// Dev-only sheets; the DEV guard drops them from production builds.
const InstrumentKit = import.meta.env.DEV && lazyNamed(() => import("./dev/InstrumentKit"), "InstrumentKit");
const FigureSheet = import.meta.env.DEV && lazyNamed(() => import("./dev/FigureSheet"), "FigureSheet");

// Imports are hoisted, so this marks the point where every module has been
// evaluated — the JS parse/eval cost sits before it.
perfMark("app:start");

// `?kit` (dev only) shows the orrery-plate component sheet instead of the app.
const showKit = import.meta.env.DEV && new URLSearchParams(window.location.search).has("kit");
// `?figs` (dev only) shows every FIG drawing with mock data; `&theme=<key>` picks the theme.
const showFigs = import.meta.env.DEV && new URLSearchParams(window.location.search).has("figs");

// Settings and workspaces come from ~/.lirah; every reader expects them loaded.
await Promise.all([initSettings(), initWorkspaces(), initOmarchyTheme()]);
// Old per-repo task and plan files move into workspaces once, before the stores read them.
await runMigrations();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ToastProvider>
      <ThemeProvider>
        <DialogProvider>
        {showKit || showFigs ? <Suspense fallback={null}>{showKit ? <InstrumentKit /> : <FigureSheet />}</Suspense> : (
        <WatcherProvider>
          <BookmarksProvider>
            <PromptTemplatesProvider>
              <FileGroupsProvider>
                  <AgentJobsProvider>
                    <TabProvider>
                     <PinnedFilesProvider>
                      <PlansProvider>
                        <TasksProvider>
                          <App />
                        </TasksProvider>
                      </PlansProvider>
                     </PinnedFilesProvider>
                    </TabProvider>
                  </AgentJobsProvider>
              </FileGroupsProvider>
            </PromptTemplatesProvider>
          </BookmarksProvider>
        </WatcherProvider>
        )}
        </DialogProvider>
        <TitleTooltips />
      </ThemeProvider>
    </ToastProvider>
  </React.StrictMode>,
);

// Retire the boot splash (index.html) once the app's first frame is on screen,
// the fonts have loaded, and the mark has been visible long enough to read as
// intentional rather than a flicker. show() is a no-op if index.html already
// showed the window.
const SPLASH_MIN_VISIBLE_MS = 650;
const firstFrame = new Promise((resolve) =>
  requestAnimationFrame(() => requestAnimationFrame(resolve)),
);
firstFrame.then(() => getCurrentWindow().show().catch(() => {}));
Promise.all([firstFrame, document.fonts.ready, window.__splashReady ?? Promise.resolve(0)])
  .then(([, , revealedAt]) => {
    const wait = Math.max(0, revealedAt + SPLASH_MIN_VISIBLE_MS - performance.now());
    setTimeout(() => {
      const splash = document.getElementById("splash");
      // A Zen shift started during boot owns the splash now and hides it itself.
      if (!splash || document.documentElement.dataset.zenShift) return;
      splash.classList.add("is-done");
      setTimeout(() => { splash.hidden = true; }, 300); // kept: Zen shifts reuse it
    }, wait);
  });
