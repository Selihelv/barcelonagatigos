import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/informes")({
  beforeLoad: () => { throw redirect({ to: "/admin" }); },
});
