// config/commonActions.ts

import { Printer, Download, Upload, Send, Plus } from "lucide-react";

export const CRUD_ACTIONS = [
  { label: "Print", icon: <Printer size={14} /> },
  { label: "Export", icon: <Download size={14} /> },
  { label: "Import", icon: <Upload size={14} /> },
  { label: "Send", icon: <Send size={14} /> },
  { label: "Create", icon: <Plus size={14} />, variant: "primary" },
];
export const CRUD_ACTIONS_2 = [
  { label: "Print", icon: <Printer size={14} /> },
  { label: "Export", icon: <Download size={14} /> },
  { label: "Send", icon: <Send size={14} /> },
];

export const SIMPLE_CREATE = [
  { label: "Create", icon: <Plus size={14} />, variant: "primary" },
];

export const BILLING_ACTIONS = [
  { label: "Drafts" },
  { label: "Quick Create" },
  { label: "Refresh" },
];

export const HISTORY_ACTIONS = [
  { label: "History" },
  { label: "Quick Create" },
  { label: "Refresh" },
];

export const EXPORT_ACTION = [
  { label: "Export", icon: <Download size={14} /> },
];

export const EXPORT_CREATE_ACTION = [
  { label: "Export", icon: <Download size={14} /> },
  { label: "Create", icon: <Plus size={14} />, variant: "primary" },
];
