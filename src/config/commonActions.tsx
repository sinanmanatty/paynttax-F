// config/commonActions.ts

import { Printer, Download, Upload, Send, Plus } from "lucide-react";

export const CRUD_ACTIONS = [
  { label: "Print",   icon: <Printer size={14} />,  variant: "primary" },
  { label: "Export",  icon: <Download size={14} />, variant: "primary" },
  { label: "Import",  icon: <Upload size={14} />,   variant: "primary" },
  { label: "Send",    icon: <Send size={14} />,     variant: "primary" },
  { label: "Create",  icon: <Plus size={14} />,     variant: "primary" },
];
export const CRUD_ACTIONS_2 = [
  { label: "Print",   icon: <Printer size={14} />,  variant: "primary" },
  { label: "Export",  icon: <Download size={14} />, variant: "primary" },
  { label: "Send",    icon: <Send size={14} />,     variant: "primary" },
];

export const SIMPLE_CREATE = [
  { label: "Create", icon: <Plus size={14} />, variant: "primary" },
];

export const BILLING_ACTIONS = [
  { label: "Drafts",       variant: "primary" },
  { label: "Quick Create", variant: "primary" },
  { label: "Refresh",      variant: "primary" },
];

export const HISTORY_ACTIONS = [
  { label: "History",      variant: "primary" },
  { label: "Quick Create", variant: "primary" },
  { label: "Refresh",      variant: "primary" },
];

export const EXPORT_ACTION = [
  { label: "Export", icon: <Download size={14} />, variant: "primary" },
];

export const EXPORT_CREATE_ACTION = [
  { label: "Export", icon: <Download size={14} />, variant: "primary" },
  { label: "Create", icon: <Plus size={14} />,     variant: "primary" },
];
