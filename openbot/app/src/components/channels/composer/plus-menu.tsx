import { IconPhoto } from "@tabler/icons-react";
import { useRouter } from "@tanstack/react-router";
import type { RefObject } from "react";
import { DuetIcon } from "@/components/duet/icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { FILE_PICKER_ACCEPT } from "./attachments";

/** What the « + » says to a screen reader. */
export const PLUS_MENU_LABEL = "Ajouter";

const ITEM = "min-h-11 gap-3 rounded-[14px] px-3 text-[15px]";

/**
 * Amend3: the composer's « + », as in the Claude and ChatGPT apps. Photos and Fichiers open the
 * same file input with a different filter (a hint, never a gate: see `FILE_PICKER_ACCEPT`), so both
 * land in the one upload path. Connexions and Compétences are the two pages a creator reaches for
 * while writing; anything else they can simply ask the agent for.
 */
export function ComposerPlusMenu({
  fileInputRef,
  disabled,
  className,
  children,
}: {
  fileInputRef: RefObject<HTMLInputElement | null>;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  // A composer drawn on its own, as tests do, has no router: the two page rows are then left out.
  const router = useRouter({ warn: false });
  const pick = (accept: string) => {
    const input = fileInputRef.current;
    if (!input) return;
    input.accept = accept;
    input.click();
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        render={
          <Button
            aria-label={PLUS_MENU_LABEL}
            className={cn(className)}
            disabled={disabled}
            size="icon"
            type="button"
            variant="ghost"
          />
        }
      >
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56 p-1.5" side="top">
        <DropdownMenuItem className={ITEM} onClick={() => pick("image/*")}>
          <IconPhoto aria-hidden size={20} stroke={1.8} />
          Photos
        </DropdownMenuItem>
        <DropdownMenuItem
          className={ITEM}
          onClick={() => pick(FILE_PICKER_ACCEPT)}
        >
          <DuetIcon name="file" size={20} />
          Fichiers
        </DropdownMenuItem>
        {router ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className={ITEM}
              onClick={() => void router.navigate({ to: "/connections" })}
            >
              <DuetIcon name="plug" size={20} />
              Connexions
            </DropdownMenuItem>
            <DropdownMenuItem
              className={ITEM}
              onClick={() => void router.navigate({ to: "/capabilities" })}
            >
              <DuetIcon name="box" size={20} />
              Compétences
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
