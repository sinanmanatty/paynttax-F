// config/commonActions.ts

import { Printer, Download, Send, Plus } from "lucide-react";

export const CRUD_ACTIONS = [
  { label: "Print",   action: "print",  icon: <Printer size={14} />,  variant: "primary" },
  { label: "Create",  action: "create", icon: <Plus size={14} />,     variant: "primary" },
];
export const CRUD_ACTIONS_2 = [
  { label: "Print",   action: "print",  icon: <Printer size={14} />,  variant: "primary" },
  { label: "Export",  action: "export", icon: <Download size={14} />, variant: "primary" },
  { label: "Send",    action: "send",   icon: <Send size={14} />,     variant: "primary" },
];

export const SIMPLE_CREATE = [
  { label: "Create", action: "create", icon: <Plus size={14} />, variant: "primary" },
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
  { label: "Export", action: "export", icon: <Download size={14} />, variant: "primary" },
];

export const EXPORT_CREATE_ACTION = [
  { label: "Export", action: "export", icon: <Download size={14} />, variant: "primary" },
  { label: "Create", action: "create", icon: <Plus size={14} />,     variant: "primary" },
];

export const PRINT_EXPORT_CREATE_ACTIONS = [
  { label: "Print",   action: "print",  icon: <Printer size={14} />,  variant: "primary" },
  { label: "Export",  action: "export", icon: <Download size={14} />, variant: "primary" },
  { label: "New Adjustment", action: "create", icon: <Plus size={14} />, variant: "primary" },
];
