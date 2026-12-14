// 商旅助手 Web API 客户端（对接 FastAPI server.py，经 Next.js rewrites 代理到 8000）

export interface ChatResult {
  user_id: string;
  session_id: string;
  intention: {
    intents: { type: string; description?: string }[];
    rewritten_query: string;
  } | null;
  agents_called: { agent_name: string; status: string; priority: number }[];
  display_text: string;
  result: unknown | null;
}

export interface UserPrefs {
  preferences: Record<string, string | string[]>;
}

export interface TripRecord {
  trip_id?: string | null;
  origin?: string | null;
  destination?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  purpose?: string | null;
  timestamp?: string;
}

export interface Activity {
  time: string;
  location: string;
  description?: string;
  transport?: string;
  lat?: number | null;
  lng?: number | null;
}

export interface DayPlan {
  day: number;
  date?: string;
  city?: string;
  theme?: string;
  activities: Activity[];
  meals?: { lunch?: string; dinner?: string };
}

export interface Itinerary {
  title?: string;
  duration?: string;
  route?: string;
  daily_plans?: DayPlan[];
  accommodation?: string;
  tips?: string[];
  solver_summary?: string;
}

export interface UserMemoryItem {
  key: string;
  value: string | string[];
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const resp = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers as Record<string, string> | undefined) },
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ detail: `HTTP ${resp.status}` }));
    throw new Error((err as { detail?: string }).detail || `HTTP ${resp.status}`);
  }
  return (await resp.json()) as T;
}

// ==================== 对话 ====================

export async function askQuestion(body: { message: string; user_id: string; session_id?: string | null }): Promise<ChatResult> {
  const payload: { message: string; user_id: string; session_id?: string; request_id?: string } = { message: body.message, user_id: body.user_id };
  if (body.session_id) payload.session_id = body.session_id;
  // request_id 留给「同一逻辑发送的重试」复用（将来加重试逻辑时在调用方生成并重传）；
  // 此处不传 → 服务端用 会话+内容哈希 兜底，天然去重双击/重复内容
  return request<ChatResult>("/api/chat", { method: "POST", body: JSON.stringify(payload) });
}

export async function checkHealth(): Promise<boolean> {
  try {
    const r = await fetch("/api/health");
    if (!r.ok) return false;
    const d = (await r.json()) as { llm?: string };
    return d.llm === "ok";
  } catch {
    return false;
  }
}

// ==================== 长期记忆（PG 持久化） ====================

export async function myPrefs(user_id: string): Promise<UserPrefs> {
  return request<UserPrefs>(`/api/users/${encodeURIComponent(user_id)}/prefs`);
}

export async function myTrips(user_id: string, limit = 20): Promise<{ history: TripRecord[] }> {
  return request<{ history: TripRecord[] }>(`/api/users/${encodeURIComponent(user_id)}/history?limit=${limit}`);
}

// ==================== 会话管理 ====================

export interface SessionSummary {
  session_id: string;
  title: string;
  message_count: number;
  started_at: string | null;
  last_at: string | null;
}

interface SessionMessage {
  role: "user" | "assistant";
  content: string;
  itinerary?: Itinerary;
  dataKey?: string;
}

export async function listSessions(user_id: string): Promise<SessionSummary[]> {
  return request<SessionSummary[]>(`/api/users/${encodeURIComponent(user_id)}/sessions`);
}

export async function deleteSession(user_id: string, session_id: string): Promise<{ deleted: string }> {
  return request<{ deleted: string }>(`/api/users/${encodeURIComponent(user_id)}/sessions/${encodeURIComponent(session_id)}`, { method: "DELETE" });
}

export async function sessionHistory(user_id: string, session_id: string): Promise<SessionMessage[]> {
  return request(`/api/users/${encodeURIComponent(user_id)}/chats?session_id=${encodeURIComponent(session_id)}`);
}
