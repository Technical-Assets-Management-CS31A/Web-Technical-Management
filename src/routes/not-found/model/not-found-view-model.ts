import { useRouter } from "@tanstack/react-router";

export const useNotFoundViewModel = () => {
  const router = useRouter();
  const path = typeof window !== "undefined" ? window.location.pathname : "";

  return {
    /** The address that failed, shown so a typo is easy to spot; hidden for the root. */
    requestedPath: path && path !== "/" ? path : "",
    year: new Date().getFullYear(),
    // A link opened in a new tab has nowhere to go back to, so fall back to the dashboard.
    goBack: () => (window.history.length > 1 ? router.history.back() : router.navigate({ to: "/home/dashboard" })),
  };
};

export type NotFoundViewModel = ReturnType<typeof useNotFoundViewModel>;
