import { useEffect, useRef, useState } from "react";
import { onlineManager, useIsMutating } from "@tanstack/react-query";
import { WifiOff } from "lucide-react";
import { toast } from "sonner";

export function OfflineBanner() {
  const [online, setOnline] = useState(true);
  const pending = useIsMutating();
  const wasOffline = useRef(false);

  useEffect(() => {
    setOnline(onlineManager.isOnline());
    return onlineManager.subscribe((on) => {
      setOnline(on);
      if (!on) wasOffline.current = true;
      else if (wasOffline.current) {
        wasOffline.current = false;
        toast.success("Conexión recuperada. Enviando los cambios guardados…");
      }
    });
  }, []);

  if (online) return null;
  return (
    <div className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-foreground px-3 py-2 text-center text-sm font-semibold text-background">
      <WifiOff className="size-4 shrink-0" />
      <span>
        Sin cobertura — puedes seguir marcando tareas, se enviarán al recuperar señal.
        {pending > 0 && ` (${pending} ${pending === 1 ? "cambio pendiente" : "cambios pendientes"})`}
      </span>
    </div>
  );
}
