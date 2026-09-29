// services/importExportService.ts
//
// Thin axios wrappers for the generic Import endpoints
// (route/routes.py: /import/{entity}/schema|preview|confirm). One
// service file covers all 11 importable entities — the entity is a
// path parameter, not a separate function per entity.

import api from "../api/api";

export type ImportFieldMeta = {
  key: string;
  label: string;
  required: boolean;
  synonyms: string[];
  kind: "text" | "number" | "boolean" | "fk" | "date" | "enum" | "json";
  resolves_against?: string | null;
};

export type ImportSchemaResponse = {
  entity: string;
  label: string;
  fields: ImportFieldMeta[];
};

export type ImportRowStatus =
  | "valid"
  | "invalid"
  | "duplicate"
  | "created"
  | "updated"
  | "skipped"
  | "failed";

export type ImportRowResult = {
  row_number: number;
  status: ImportRowStatus;
  errors: string[];
  warnings: string[];
  resolved: Record<string, any>;
  duplicate_of_id?: number | null;
};

export type ImportSummary = {
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
};

export type ImportResponse = {
  entity: string;
  summary: ImportSummary;
  results: ImportRowResult[];
};

export type RowAction = "skip" | "update" | "create";

export const getImportSchema = async (entity: string): Promise<ImportSchemaResponse> => {
  const response = await api.get(`/import/${entity}/schema`);
  return response.data;
};

export const previewImport = async (
  entity: string,
  mapping: Record<string, string>,
  rows: Record<string, any>[],
): Promise<ImportResponse> => {
  const response = await api.post(`/import/${entity}/preview`, { mapping, rows });
  return response.data;
};

export const confirmImport = async (
  entity: string,
  mapping: Record<string, string>,
  rows: Record<string, any>[],
  rowActions: Record<number, RowAction>,
): Promise<ImportResponse> => {
  const response = await api.post(`/import/${entity}/confirm`, {
    mapping,
    rows,
    row_actions: rowActions,
  });
  return response.data;
};
