import { useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { saveLastPrompt } from "./useTextareaShortcuts";
import { buildPrompt } from "./buildPrompt";
import { useToast } from "../features/toast";
import { agentViewSent } from "../features/agent-view/useAgentView";

/**
 * Empties the CLI's input line (Ctrl+U) before something is typed into it.
 * An interrupt puts a queued prompt back in Claude's input, where the agent
 * view hides it; what is typed next would be appended to it.
 */
export async function clearCliInput(sessionId) {
  // shortcut: clears one line, repeat it when leftovers of several lines show up.
  await invoke('write_to_terminal', { sessionId, data: '\x15' });
  // A gap, so the TUI reads the key apart from the text that follows.
  await new Promise((resolve) => setTimeout(resolve, 60));
}

/**
 * Clears the CLI's input line and types `text` into it, without submitting.
 * Long prompts (a late plan chunk runs to 30 KB) reach the agent in several
 * reads; without paste markers it can take a later burst for the whole input
 * and drop the start. Bracketed paste marks both ends, as a real paste would.
 * ESC is stripped so the text can't end the paste early.
 */
export async function typeIntoCli(sessionId, text, { bracketed = false } = {}) {
  const data = bracketed ? `\x1b[200~${text.replace(/\x1b/g, '')}\x1b[201~` : text;
  await clearCliInput(sessionId);
  await invoke('write_to_terminal', { sessionId, data });
  agentViewSent(sessionId, text);
}

/**
 * Hook that builds and sends prompts to the terminal.
 *
 * The assembly itself lives in `buildPrompt` so the composer can render the
 * same payload before it is sent. This hook owns only the send and the
 * post-send state reset. On a failed write it shows an error toast and
 * leaves the prompt and context in place, so nothing typed is lost.
 */
export function usePromptSender({
  terminalSessionId,
  terminalRef,
  getTextareaContent,
  selectedFiles,
  currentPath,
  fileStates,
  keepFilesAfterSend,
  selectedTemplateId,
  getTemplateById,

  formatFileAnalysis,
  getLineCount,
  getViewModeLabel,
  selectedElements,
  // State setters (callbacks)
  setTextareaContent,
  clearFileSelection,
  clearSelectedElements,
  clearSelectedTemplate,
  linkedRepos,
  clearLinkedRepos,
  pinnedFeatures,
  clearFeatures,
}) {
  const { error: toastError } = useToast();
  const sendingRef = useRef(false);

  const sendPrompt = useCallback(async () => {
    if (!terminalSessionId) return;

    const textareaContent = getTextareaContent();
    const { text: fullCommand } = buildPrompt({
      textareaContent,
      selectedFiles,
      currentPath,
      fileStates,
      selectedTemplateId,
      getTemplateById,
      formatFileAnalysis,
      getLineCount,
      getViewModeLabel,
      selectedElements,
      linkedRepos,
      pinnedFeatures,
    });

    if (!fullCommand) return;
    // A second Ctrl+Enter during the Enter delay would type the prompt twice.
    if (sendingRef.current) return;
    sendingRef.current = true;

    try {
      // Type the payload, then submit it with a separate carriage return
      // after a short delay.
      await typeIntoCli(terminalSessionId, fullCommand, { bracketed: !!terminalRef.current?.bracketedPaste?.() });
    } catch (error) {
      sendingRef.current = false;
      console.error('Failed to send to terminal:', error);
      toastError(`Prompt not sent: ${error?.message || error || 'terminal write failed'}. Your prompt and context are kept.`);
      return;
    }

    terminalRef.current?.focus?.();

    // Typed: reset the box now, not after the Enter delay, so the send feels
    // instant. Ctrl+Shift+Z restores the prompt.
    saveLastPrompt(textareaContent);

    // Only clear the text that was sent; anything typed since stays.
    setTextareaContent((prev) => (prev === textareaContent ? '' : prev));

    // Clear file selection only if persistence is disabled
    if (!keepFilesAfterSend) {
      clearFileSelection();
      clearSelectedElements?.();
      if (clearLinkedRepos) clearLinkedRepos();
      if (clearFeatures) clearFeatures();
    }

    if (clearSelectedTemplate) clearSelectedTemplate();

    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await invoke('write_to_terminal', { sessionId: terminalSessionId, data: '\r' });
    } catch (error) {
      sendingRef.current = false;
      console.error('Failed to send Enter:', error);
      toastError('Prompt was typed into the terminal but not submitted. Press Enter there.');
      return;
    }
    sendingRef.current = false;
  }, [terminalSessionId, getTextareaContent, selectedFiles, currentPath, fileStates, keepFilesAfterSend, selectedTemplateId, getTemplateById, formatFileAnalysis, getLineCount, getViewModeLabel, selectedElements, clearSelectedElements, terminalRef, setTextareaContent, clearFileSelection, clearSelectedTemplate, linkedRepos, clearLinkedRepos, pinnedFeatures, clearFeatures, toastError]);

  return sendPrompt;
}
