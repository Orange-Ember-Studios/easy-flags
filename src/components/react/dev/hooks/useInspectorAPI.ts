import { authFetch } from "@/infrastructure/auth/auth-fetch";
import type { ColumnInfo } from "../types";

interface APIResponse<T> {
  data?: T;
  tables?: unknown[];
  schema?: ColumnInfo[];
  [key: string]: unknown;
}

interface ConvertedData {
  [key: string]: unknown;
}

/**
 * Custom hook for handling all API calls to the database inspector
 */
export function useInspectorAPI() {
  const makeRequest = async <T>(
    action: string,
    payload?: Record<string, unknown>,
  ): Promise<APIResponse<T>> => {
    let response: Response;
    try {
      response = await authFetch("/api/admin/db-inspector", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new Error(`Network Error: could not reach the inspector API (${reason})`);
    }

    if (!response.ok) {
      let detail = "";
      try {
        const body = (await response.json()) as { error?: string };
        detail = body?.error ? String(body.error) : "";
      } catch {
        // Body is not JSON (HTML error page, empty, etc.) — fall back to text
        try {
          const text = (await response.text()).trim();
          detail = text.slice(0, 300);
        } catch {
          detail = "";
        }
      }
      const status = `${response.status}${response.statusText ? ` ${response.statusText}` : ""}`;
      throw new Error(
        detail ? `API Error: ${status} - ${detail}` : `API Error: ${status}`,
      );
    }

    return response.json();
  };

  const fetchTables = () => makeRequest<unknown[]>("getTables");

  const fetchTableSchema = (table: string) =>
    makeRequest<ColumnInfo[]>("getTableSchema", { table });

  const fetchTableData = (table: string, limit: number) =>
    makeRequest<Record<string, unknown>[]>("getTableData", {
      table,
      limit,
    });

  const addRow = (table: string, rowData: ConvertedData) =>
    makeRequest("addRow", { table, rowData });

  const deleteRow = (table: string, rowId: string | number, primaryKey: string) =>
    makeRequest("deleteRow", { table, rowId, primaryKey });

  const updateRow = (table: string, rowId: string | number, rowData: ConvertedData) =>
    makeRequest("updateRow", { table, rowId, rowData });

  return {
    makeRequest,
    fetchTables,
    fetchTableSchema,
    fetchTableData,
    addRow,
    deleteRow,
    updateRow,
  };
}
