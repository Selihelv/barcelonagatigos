import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Colonias — Voluntariado felino" },
      { name: "description", content: "Abre la app y mira qué toca hoy en tu colonia de gatos." },
      { property: "og:title", content: "Colonias — Voluntariado felino" },
      { property: "og:description", content: "Abre la app y mira qué toca hoy en tu colonia de gatos." },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/hoy" });
  },
});
