import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { waUrl } from "@/lib/whatsapp";

/** Real link to WhatsApp with a pre-written message: works on mobile and desktop without popup blocking. */
export function WhatsAppButton({ text, children, size = "lg", className }: { text: string; children: React.ReactNode; size?: "sm" | "lg" | "default"; className?: string }) {
  return (
    <a href={waUrl(text)} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline", size }), "w-full", className)}>
      {children}
    </a>
  );
}
