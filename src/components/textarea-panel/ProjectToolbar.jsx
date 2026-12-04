import { ChevronDown } from "@/components/icons";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { FileGroupsMenuItems } from "../../features/file-groups";

// The project's context sets (saved context) behind one menu.
export function ProjectToolbar({ projectPath, onLoadGroup, onSaveGroup, fileCount, label = "project", trigger }) {
  return (
    <div className="flex items-center gap-0.5">
      <DropdownMenu hover>
        <DropdownMenuTrigger asChild>
          {trigger ?? <Button variant="ghost" size="panel" aria-label="Project actions and saved sets">
            {label}
            <ChevronDown size={12} />
          </Button>}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top" className="w-56 text-xs">
          <DropdownMenuLabel
            title="Saved sets for this project. Replace or add to what is attached."
          >
            Saved sets
          </DropdownMenuLabel>
          <FileGroupsMenuItems
            projectPath={projectPath}
            onLoadGroup={onLoadGroup}
            onSaveGroup={onSaveGroup}
            hasSelectedFiles={fileCount > 0}
          />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
