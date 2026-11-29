# Tasks

A user adds a task in the Tasks panel, marks it done, and deletes it.

## Setup
Run `lirah tabs open ~/project`, then `sleep 2`.

## Steps
1. Click the tab `tasks` (in the Workspace pane's frame line).
   **Expect:** a one-line `New task` text field, with no `plan contexts` button showing.
2. Click `New task`.
   **Expect:** a `plan contexts` button and the hints `add`, `new line`, `leave` appear under the field.
3. Type `Check the QA flow` into `New task` and press Enter.
   **Expect:** a button `Check the QA flow` in the list, the tab now reads `tasks 1`, and `New task` is empty.
4. Press Escape.
   **Expect:** the `plan contexts` button is gone.
5. Click `Mark done` for that task.
   **Expect:** the task shows as done (moved to a done section, struck through, or its button now reads reopen).
6. Delete the task with `Delete task` (confirm if asked).
   **Expect:** `Check the QA flow` is no longer anywhere on the page.
