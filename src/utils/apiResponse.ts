export function getResponseList<T>(response: any): T[] {
  const candidates = collectResponseCandidates(response);

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate;
  }

  return [];
}

export function getResponseObject<T>(response: any, fallback: T): T {
  const candidates = collectResponseCandidates(response);

  for (const candidate of candidates) {
    if (
      candidate &&
      typeof candidate === "object" &&
      !Array.isArray(candidate) &&
      !isResponseWrapper(candidate)
    ) {
      return candidate as T;
    }
  }

  return fallback;
}

function isResponseWrapper(value: any): boolean {
  if (!value || typeof value !== "object" || !("data" in value)) return false;

  return (
    "success" in value ||
    "status" in value ||
    "statusText" in value ||
    "headers" in value ||
    "config" in value ||
    "request" in value
  );
}

function collectResponseCandidates(response: any): any[] {
  const candidates: any[] = [];
  const seen = new Set<any>();

  const visit = (value: any) => {
    if (value == null || seen.has(value)) return;
    seen.add(value);
    candidates.push(value);

    if (typeof value !== "object") return;

    visit(value.data);
    visit(value.items);
    visit(value.results);
    visit(value.records);
    visit(value.list);
    visit(value.rows);
  };

  visit(response);
  return candidates;
}
