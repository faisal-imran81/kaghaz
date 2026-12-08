import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge only knows Tailwind's default theme. Our custom tokens in
 * globals.css have to be listed here, otherwise `text-h1` is read as a colour
 * and dropped when `text-ink` is also present. Keep this in step with @theme.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["caption", "small", "body", "lead", "h4", "h3", "h2", "h1", "display"],
      shadow: ["sheet", "sheet-raised"],
      ease: ["paper"],
      container: ["reading", "page"],
    },
  },
});

/** Join class names and let later Tailwind classes win over earlier ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
