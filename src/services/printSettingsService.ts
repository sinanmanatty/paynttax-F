import api from "../api/api";

export type PrintSettingsPayload = {
  print_mode?: string;
  selected_template?: string | null;
  regular_settings?: Record<string, unknown> | null;
  thermal_settings?: Record<string, unknown> | null;
  dot_matrix_settings?: Record<string, unknown> | null;
  designer_settings?: Record<string, unknown> | null;
  barcode_settings?: Record<string, unknown> | null;
};

export type PrintSettingsRecord = {
  id: number;
  admin_id: number;
  print_mode: string;
  selected_template: string | null;
  regular_settings: Record<string, unknown> | null;
  thermal_settings: Record<string, unknown> | null;
  dot_matrix_settings: Record<string, unknown> | null;
  designer_settings: Record<string, unknown> | null;
  barcode_settings: Record<string, unknown> | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type PrintTemplatePayload = {
  export_version?: number;
  template_name: string;
  print_type?: string;
  print_mode?: string;
  selected_template?: string | null;
  settings: Record<string, unknown>;
  is_default?: boolean;
};

export type PrintTemplateRecord = {
  id: number;
  admin_id: number;
  template_name: string;
  print_type: string;
  print_mode: string;
  selected_template: string | null;
  settings: Record<string, unknown>;
  is_default: boolean;
  is_active: boolean;
  created_by: number | null;
  updated_by: number | null;
  created_at: string;
  updated_at: string;
};

type PrintSettingsResponse = {
  success: boolean;
  data: PrintSettingsRecord | null;
  message?: string;
};

type PrintTemplateResponse = {
  success: boolean;
  data: PrintTemplateRecord;
  message?: string;
};

type PrintTemplateListResponse = {
  success: boolean;
  data: PrintTemplateRecord[];
  message?: string;
};

export const getPrintSettings = () =>
  api.get<PrintSettingsResponse>("/print-settings");

export const savePrintSettings = (payload: PrintSettingsPayload) =>
  api.put<PrintSettingsResponse>("/print-settings", payload);

export const resetPrintSettings = () =>
  api.delete<{ success: boolean; message: string }>("/print-settings");

export const getPrintTemplates = (params?: {
  print_type?: string;
  print_mode?: string;
}) => api.get<PrintTemplateListResponse>("/print-templates", { params });

export const getPrintTemplate = (templateId: number) =>
  api.get<PrintTemplateResponse>(`/print-templates/${templateId}`);

export const createPrintTemplate = (payload: PrintTemplatePayload) =>
  api.post<PrintTemplateResponse>("/print-templates", payload);

export const updatePrintTemplate = (
  templateId: number,
  payload: Partial<PrintTemplatePayload> & { note?: string },
) => api.put<PrintTemplateResponse>(`/print-templates/${templateId}`, payload);

export const deletePrintTemplate = (templateId: number) =>
  api.delete<{ success: boolean; message: string }>(
    `/print-templates/${templateId}`,
  );

export const setDefaultPrintTemplate = (templateId: number) =>
  api.put<PrintTemplateResponse>(`/print-templates/${templateId}/default`);
