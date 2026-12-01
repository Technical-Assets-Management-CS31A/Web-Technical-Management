import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { auditLogApi } from "../api/logs_api";
import { toAuditEntries } from "../lib/auditLog";
import { useAllUsers } from "./userHooks";
import { useAllStations } from "./roomHooks";

export const AUDIT_LOG_KEY = ["audit-log"] as const;

/** The newest 100 audit rows, with each actor resolved to a name (the backend sends ids only). */
export const useAuditLog = () => {
    const logs = useQuery({ queryKey: AUDIT_LOG_KEY, queryFn: auditLogApi });
    // Include archived accounts so rows written by a since-deleted user still show a name.
    const users = useQuery(useAllUsers(true));
    const stations = useQuery(useAllStations());

    const data = useMemo(
        () => (logs.data ? toAuditEntries(logs.data, users.data ?? [], stations.data ?? []) : undefined),
        [logs.data, users.data, stations.data],
    );

    return { data, isLoading: logs.isLoading, isError: logs.isError };
};

/**
 * One audit row. The backend has no GET /audit-log/{id}, so this finds it in the same list the
 * Activity logs page shows (shared cache, so opening a row from the list costs no extra request).
 */
export const useAuditLogById = (id: string) => {
    const { data, isLoading, isError } = useAuditLog();
    return { data: data?.find((log) => log.id === id), isLoading, isError };
};
