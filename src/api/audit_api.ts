import { api } from "./axios";
import { toListQuery, toPaged, unwrap } from "./paging";
import { fileNameFrom, rethrowBlobError } from "../lib/download";
import type {
  AuditDetailDto,
  AuditDto,
  AuditListParams,
  AuditScanBatchDto,
  Paged,
  RoomRosterDto,
} from "../@types/types";

// F7 physical inventory audits. A room's roster is every live, non-retired asset whose home room it is.
// Scans are classified against it; completing an audit records every unscanned roster item as MISSING.

const audit_end_point = "/audits";

export type AuditFileFormat = "pdf" | "csv" | "xlsx";
export type DownloadedFile = { blob: Blob; fileName: string };

export const listAuditsApi = async (params: AuditListParams): Promise<Paged<AuditDto>> => {
  const response = await api.get(audit_end_point, { params: toListQuery(params) });
  return toPaged<AuditDto>(response.data, params);
};

export const getAuditApi = async (id: string): Promise<AuditDetailDto> => {
  const response = await api.get(`${audit_end_point}/${id}`);
  return unwrap(response.data);
};

export const startAuditApi = async (roomId: string): Promise<{ audit: AuditDto }> => {
  const response = await api.post(audit_end_point, { roomId });
  return unwrap(response.data);
};

/**
 * Sends scanned QR values (tams:asset:<uuid>, or a bare uuid). Each scan carries its own id, so
 * sending the same scan twice is harmless: the server reports it as a duplicate.
 */
export const scanAuditBatchApi = async ({ id, values }: { id: string; values: string[] }): Promise<AuditScanBatchDto> => {
  const now = new Date().toISOString();
  const scans = values.map((scannedValue) => ({ clientScanId: crypto.randomUUID(), scannedValue, scannedAt: now }));
  const response = await api.post(`${audit_end_point}/${id}/scans:batch`, { scans });
  return unwrap(response.data);
};

export const completeAuditApi = async (id: string): Promise<AuditDetailDto> => {
  const response = await api.post(`${audit_end_point}/${id}/complete`);
  return unwrap(response.data);
};

export const signOffAuditApi = async (id: string): Promise<AuditDto> => {
  const response = await api.post(`${audit_end_point}/${id}/sign-off`);
  return unwrap(response.data);
};

export const auditReportApi = async ({ id, format }: { id: string; format: AuditFileFormat }): Promise<DownloadedFile> => {
  try {
    const response = await api.get(`${audit_end_point}/${id}/report`, { params: { format }, responseType: "blob" });
    return { blob: response.data, fileName: fileNameFrom(response, `audit-report.${format}`) };
  } catch (err) {
    return rethrowBlobError(err);
  }
};

/** A filled-in checklist (CSV or XLSX with a "found" column) becomes a completed audit of that room. */
export const importAuditApi = async ({ roomId, file }: { roomId: string; file: File }): Promise<AuditDetailDto> => {
  const body = new FormData();
  body.append("roomId", roomId);
  body.append("file", file);
  const response = await api.post(`${audit_end_point}/import`, body);
  return unwrap(response.data);
};

// ── Room rosters and checklists (FR-7.2, FR-7.7) ─────────────────────────────

export const roomRosterApi = async (roomId: string): Promise<RoomRosterDto> => {
  const response = await api.get(`/rooms/${roomId}/roster`);
  return unwrap(response.data);
};

/** Makes this room the home room of the given assets. */
export const addToRosterApi = async ({ roomId, assetIds }: { roomId: string; assetIds: string[] }): Promise<RoomRosterDto> => {
  const response = await api.post(`/rooms/${roomId}/roster`, { assetIds });
  return unwrap(response.data);
};

export const roomChecklistApi = async ({ roomId, format }: { roomId: string; format: "csv" | "xlsx" }): Promise<DownloadedFile> => {
  try {
    const response = await api.get(`/rooms/${roomId}/checklist:export`, { params: { format }, responseType: "blob" });
    return { blob: response.data, fileName: fileNameFrom(response, `checklist.${format}`) };
  } catch (err) {
    return rethrowBlobError(err);
  }
};
