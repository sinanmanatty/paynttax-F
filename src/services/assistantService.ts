import api from "../api/api";

export type AssistantTableView = {
  type: "table";
  title: string;
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
  totalRows: number;
};
export type AssistantChartView = {
  type: "chart";
  title: string;
  kind: "bar" | "line";
  labels: string[];
  series: { name: string; values: number[] }[];
};
export type AssistantView = AssistantTableView | AssistantChartView;
export type AssistantLink = { label: string; path: string };

export type AssistantMessage = {
  role: "user" | "assistant";
  content: string;
  views?: AssistantView[];
  links?: AssistantLink[];
};

export type AssistantReply = { reply: string; toolsUsed: string[]; views: AssistantView[]; links: AssistantLink[] };

export const getAssistantStatus = async (): Promise<{ enabled: boolean; tools: string[] }> => {
  const response = await api.get("/assistant/status");
  return response.data?.data ?? { enabled: false, tools: [] };
};

export const askAssistant = async (messages: AssistantMessage[], language = "en"): Promise<AssistantReply> => {
  const response = await api.post("/assistant/chat", {
    messages: messages.map(({ role, content }) => ({ role, content })),
    language,
  });
  const data = response.data?.data ?? {};
  return { reply: data.reply ?? "", toolsUsed: data.toolsUsed ?? [], views: data.views ?? [], links: data.links ?? [] };
};

export const ASSISTANT_PREF_KEY = "paynttax_assistant_enabled";

export const getAssistantUserPreference = (): boolean => {
  try {
    const val = localStorage.getItem(ASSISTANT_PREF_KEY);
    return val === null ? true : val === "true";
  } catch {
    return true;
  }
};

export const setAssistantUserPreference = (enabled: boolean): void => {
  try {
    localStorage.setItem(ASSISTANT_PREF_KEY, String(enabled));
  } catch {
    // ignore
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("paynttax-assistant-preference-changed", { detail: { enabled } }));
  }
};
