import { invoke } from "@tauri-apps/api/core";
import { Textarea } from "../ui/textarea";
import { Tooltip, TooltipTrigger, TooltipContent } from "../ui/tooltip";
import { Button } from "../ui/button";
import { KeyChord } from "../instrument/Keycap";
import { Send, Undo } from "@/components/icons";
import { AtMentionModal } from "../../features/at-mention";
import { useAutoGrow } from "../../hooks/useAutoGrow";
import { useBlockCaret } from "../../hooks/useBlockCaret";
import { useToast } from "../../features/toast";

export function TextareaArea({
  textareaRef,
  value,
  onChange,
  onKeyDown,
  disabled,
  onClearContext,
  sessionId,
  handleSend,
  isSendDisabled,
  sendBlockedReason,
  budgetExhausted = false,
  atMentionActive,
  atMentionResults,
  atMentionSelectedIndex,
  onAtMentionSelect,
  currentPath,
  atMentionQuery,
  selectedFiles,
  fileStates,
  toolbar,
  picker,
}) {
  const sortedAtMentionResults = atMentionResults || [];
  // One line until there is more to show, at any pane width.
  useAutoGrow(textareaRef, value, { maxLines: 8 });
  const { caretRef } = useBlockCaret(textareaRef, value);
  const { error: toastError } = useToast();

  // A pasted image is saved to a file and its path goes into the prompt, where the agent reads it.
  // shortcut: the bytes cross as a JSON array, fine for screenshots; send raw bytes if large images get slow.
  const onPaste = async (e) => {
    const file = [...e.clipboardData.items].find((i) => i.kind === 'file' && i.type.startsWith('image/'))?.getAsFile();
    if (!file) return;
    e.preventDefault();
    try {
      const path = await invoke('save_pasted_image', { bytes: Array.from(new Uint8Array(await file.arrayBuffer())), ext: file.type.slice(6) });
      const el = textareaRef.current;
      const at = el.selectionStart + path.length + 1;
      onChange(`${el.value.slice(0, el.selectionStart)}${path} ${el.value.slice(el.selectionEnd)}`);
      requestAnimationFrame(() => el.setSelectionRange(at, at));
    } catch (error) {
      toastError(`Image not attached: ${error?.message || error}`);
    }
  };

  return (
    <div className="relative flex flex-col gap-1">
      {/* The input well takes the full width; one control bank runs under it
          (prompt tools on the left, send actions on the right edge). The caret
          is positioned relative to the inner box, which aligns with the textarea. */}
      <div
        className="ins-well flex min-w-0 min-h-[44px] pl-[10px] pr-1.5 py-1.5 cursor-text"
        onMouseDown={(e) => {
          // Clicks in the well's empty space below the text land in the input.
          if (e.target === e.currentTarget) {
            e.preventDefault();
            textareaRef.current?.focus();
          }
        }}
      >
        <div className="relative flex flex-1 min-h-0 self-start py-0.5">
          <span className="absolute left-0 top-[5px] text-[var(--ins-lamp)] select-none pointer-events-none" aria-hidden="true">❯</span>
          <span ref={caretRef} className="tui-caret" aria-hidden="true" hidden />
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            disabled={disabled}
            placeholder={disabled ? "waiting for terminal session…" : "type a prompt, @ to mention files, / for commands, paste an image"}
            aria-label="Multi-line command input"
            aria-describedby="textarea-instructions"
            rows={1}
            className="w-full flex-1 resize-none shadow-none! pl-5 pr-0 py-1 min-h-0 max-h-none caret-transparent focus-visible:outline-none"
            style={{ backgroundColor: 'transparent' }}
          />
        </div>
      </div>
      <div className="flex items-center gap-2 min-w-0">
        <div className="min-w-0">{toolbar}</div>
        <div className="ml-auto flex items-center gap-1 shrink-0">
          {budgetExhausted && (
            <span className="flex items-baseline gap-1 text-[11px] font-mono mr-1">
              <span className="tube-overflow">OVER</span>
              <span className="engraved-label">budget</span>
            </span>
          )}
          <span id="textarea-instructions" className="sr-only">
            Press Enter to send, Shift+Enter for a new line.
          </span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="xs"
                onClick={onClearContext}
                disabled={!sessionId}
                aria-label="Clear CLI context"
                className="px-1.5 text-muted-foreground"
              >
                <Undo size={12} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Clear CLI Context (Ctrl+Shift+L)</TooltipContent>
          </Tooltip>
          {/* The key hint sits against the action it fires. */}
          <KeyChord keys={["↵"]} size="sm" className="ml-1" />
          <Tooltip>
            <TooltipTrigger asChild>
              {/* A disabled button swallows pointer events, so the reason would
                  never surface. The wrapper keeps the tooltip reachable. */}
              <span className="inline-flex">
                <Button
                  size="xs"
                  onClick={handleSend}
                  disabled={isSendDisabled}
                  className={`gap-1 px-1.5 disabled:opacity-100 disabled:bg-transparent disabled:text-muted-foreground ${isSendDisabled ? 'pointer-events-none' : ''}`}
                  aria-label={sendBlockedReason ? `Send to CLI — unavailable: ${sendBlockedReason}` : 'Send to CLI'}
                >
                  <Send size={12} />
                  send
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {sendBlockedReason || 'Send to CLI (Enter)'}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
      {picker}
      {atMentionActive && sortedAtMentionResults.length > 0 && (
        <AtMentionModal
          results={atMentionResults}
          selectedIndex={atMentionSelectedIndex}
          onSelect={onAtMentionSelect}
          currentPath={currentPath}
          query={atMentionQuery}
          selectedFiles={selectedFiles}
          fileStates={fileStates}
        />
      )}
    </div>
  );
}
