import { useEffect } from "react";
import { ChevronDown, Close } from "@/components/icons";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Keycap } from "../instrument/Keycap";
import { EmptyPlate } from "../EmptyState";
import { Lamp } from "../instrument/Lamp";
import { joinKeys } from "../instrument/FrameHints";
import { shortcutKeys } from "../../lib/shortcuts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { usePromptTemplates } from "../../features/templates";

const OPEN_KEYS = joinKeys(shortcutKeys("templates") ?? ["alt", "alt"]);

// The "instructions" picker: templates (global, single-select) are text added
// to the prompt. Alt+Alt opens it (controlled `open`).
export function TemplateSelector({
  selectedTemplateId,
  onSelectTemplate,
  onManageTemplates,
  open,           // Controlled open state
  onOpenChange,   // Callback to change open state
  // Off where the selected template is already shown (the context pane's chips).
  showSelectedBadge = true,
  trigger,        // Replaces the default `instructions ⌄` button
}) {
  const { templates } = usePromptTemplates();

  const selectedTemplate = templates.find(t => t.id === selectedTemplateId);

  // An active template is a lit state: lamp-coloured outline, no fill.
  const badgeStyle = 'text-[var(--ins-lamp)] shadow-[inset_0_0_0_1px_var(--ins-lamp)] hover:bg-foreground/10';

  const activeParts = [
    selectedTemplate && `template: ${selectedTemplate.title}`,
  ].filter(Boolean);
  const triggerTitle = activeParts.length > 0
    ? `Instructions · ${activeParts.join(' · ')}  ·  ${OPEN_KEYS}`
    : `Instructions: templates  ·  ${OPEN_KEYS}`;

  return (
    <div className="flex items-center gap-1">
      {selectedTemplate && showSelectedBadge && (
        <Badge
          variant="outline"
          className={`text-[11px] px-1.5 py-0 h-4.5 gap-0.5 cursor-pointer hover:bg-opacity-20 whitespace-nowrap border-0 ${badgeStyle}`}
          onClick={() => onSelectTemplate(null)}
          title={`Click to clear template  ·  ${OPEN_KEYS}`}
        >
          {selectedTemplate.title}
          <Close size={10} className="flex-shrink-0 hover:opacity-70" />
        </Badge>
      )}
      <DropdownMenu hover open={open} onOpenChange={onOpenChange}>
        <DropdownMenuTrigger asChild>
          {trigger ?? <Button
            variant="ghost"
            size="panel"
            data-lit={activeParts.length > 0 || undefined}
            aria-label={`Instructions (${OPEN_KEYS})${activeParts.length ? `: ${activeParts.join(', ')}` : ''}`}
            title={triggerTitle}
          >
            <span>instructions</span>
            <ChevronDown size={12} />
          </Button>}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top" className="w-60 text-xs">
          <TemplateMenuItems templates={templates} selectedTemplateId={selectedTemplateId} onSelectTemplate={onSelectTemplate} onManageTemplates={onManageTemplates} onClose={() => onOpenChange?.(false)} />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

// The menu's rows, for any menu that holds the templates (the selector above,
// the context pane's folded add menu).
export function TemplateMenuItems({ templates, selectedTemplateId, onSelectTemplate, onManageTemplates, onClose }) {
  // 1-9 pick a template while these rows are on screen.
  useEffect(() => {
    const handleKeyDown = (e) => {
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= 9 && num - 1 < templates.length) {
        e.preventDefault();
        onSelectTemplate(templates[num - 1].id);
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [templates, onSelectTemplate, onClose]);

  return (
    <>
      <DropdownMenuLabel>templates · all projects</DropdownMenuLabel>
      {templates.length === 0 ? (
        <DropdownMenuItem disabled className="pl-3 data-[disabled]:opacity-100">
          <EmptyPlate className="p-0" title="No templates yet" />
        </DropdownMenuItem>
      ) : (
        <>
          <DropdownMenuItem
            onClick={() => onSelectTemplate(null)}
            className="flex items-center justify-between text-[11px] py-1.5 pl-3"
          >
            <span className="text-muted-foreground">No template</span>
            {!selectedTemplateId && <Lamp state="on" label="Selected" />}
          </DropdownMenuItem>
          {templates.map((template, index) => (
            <DropdownMenuItem
              key={template.id}
              onClick={() => onSelectTemplate(template.id)}
              className={`flex items-center justify-between text-[11px] py-1.5 pl-3 ${selectedTemplateId === template.id ? 'ins-row-selected' : ''
                }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                {index < 9 ? (
                  <Keycap size="sm">{index + 1}</Keycap>
                ) : (
                  <span className="w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate pr-2">{template.title}</span>
              </span>
              {selectedTemplateId === template.id && <Lamp state="on" label="Selected" />}
            </DropdownMenuItem>
          ))}
        </>
      )}
      <DropdownMenuItem
        onClick={onManageTemplates}
        className="text-[11px] py-1.5 pl-3"
      >
        Manage templates…
      </DropdownMenuItem>
    </>
  );
}
