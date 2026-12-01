import { api } from "./axios";
import { unwrap } from "./paging";
import type { PurgeResultDto } from "../@types/types";

// Admin-only end-of-project deletion (G5). Irreversible: the server refuses unless the body says DELETE.

export const PURGE_CONFIRM_WORD = "DELETE";

export type PurgeKind = "biometrics" | "checkout-photos";

export const runPurgeApi = async (kind: PurgeKind): Promise<PurgeResultDto> => {
  const path = kind === "biometrics" ? "purge-biometrics" : "purge-checkout-photos";
  const response = await api.post(`/data-retention/${path}`, { confirm: PURGE_CONFIRM_WORD });
  return unwrap(response.data);
};

/** The printable deletion record (an HTML page), fetched with the session's token. */
export const purgeSummaryHtmlApi = async (purgeId: string): Promise<string> => {
  const response = await api.get(`/data-retention/purges/${purgeId}/summary`, { responseType: "text" });
  return String(response.data);
};
