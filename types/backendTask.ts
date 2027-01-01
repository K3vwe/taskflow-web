export type BackendTask = {
  id: string;
  title: string;
  description: string | null;
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | null;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED";

  due_at: string | null;
  created_at: string;
  started_at?: string | null;
  completed_at?: string | null;

  user_id: string;
};