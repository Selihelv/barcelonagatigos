import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function NotificationsBell({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const key = ["notifications", userId];
  const list = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications").select("*").eq("user_id", userId)
        .order("created_at", { ascending: false }).limit(30);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
  });

  useEffect(() => {
    const ch = supabase
      .channel(`notif-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        () => qc.invalidateQueries({ queryKey: key }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const markRead = useMutation({
    mutationFn: async () => {
      await supabase.from("notifications").update({ read_at: new Date().toISOString() })
        .eq("user_id", userId).is("read_at", null);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  const items = list.data ?? [];
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <Popover onOpenChange={(o) => { if (!o && unread) markRead.mutate(); }}>
      <PopoverTrigger asChild>
        <button aria-label="Avisos" className="relative grid size-10 place-items-center rounded-full bg-secondary">
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-tomato px-1 text-xs font-bold text-primary-foreground">
              {unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <p className="border-b px-4 py-3 font-display font-semibold">Avisos</p>
        <div className="max-h-96 overflow-y-auto">
          {items.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted-foreground">No tienes avisos.</p>}
          {items.map((n) => (
            <div key={n.id} className={cn("border-b px-4 py-3 last:border-0", !n.read_at && "bg-mint/10")}>
              <p className="font-semibold">{n.title}</p>
              {n.body && <p className="text-sm text-muted-foreground">{n.body}</p>}
              <p className="mt-1 text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: es })}
              </p>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
