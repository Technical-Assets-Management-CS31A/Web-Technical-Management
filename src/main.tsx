import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import NotFound from "./routes/not-found/ui/not-found-screen";
import { routeTree } from "./routes/__root";
import { initTheme } from "./theme/theme";

initTheme();

const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  defaultNotFoundComponent: NotFound,
  // Show the 404 at the root, full screen. The default ("fuzzy") renders it inside the deepest matching
  // layout, so /home/typo would show it next to the sidebar.
  notFoundMode: "root",
});

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>
);
