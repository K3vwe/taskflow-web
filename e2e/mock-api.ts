import { test as base, expect } from "@playwright/test";
import type { BackendTask } from "../types/backendTask";

export const user = {
  id: "00000000-0000-4000-8000-000000000001",
  fullname: "Demo User",
  username: "demo",
  email: "demo@example.test",
};
export const password = "test-only-1234";
const session = { user, access_token: "mock-token", token_type: "bearer" };
interface State {
  offline: boolean;
  expired: boolean;
  failNextUpdate: boolean;
  tasks: BackendTask[];
}

// An isolated API per test survives reloads within that test only.
export const test = base.extend<{ api: State }>({
  api: [
    async ({ context, baseURL }, use) => {
      const state: State = {
        offline: false,
        expired: false,
        failNextUpdate: false,
        tasks: [],
      };
      const unexpected: string[] = [];
      let nextId = 1;
      await context.route("**/*", async (route) => {
        const req = route.request();
        const url = new URL(req.url());
        const method = req.method();
        const fail = () => {
          unexpected.push(method + " " + url.origin + url.pathname);
          return route.abort("blockedbyclient");
        };
        if (url.origin !== baseURL) return fail();
        const prefix = "/__e2e__/api/v1";
        if (!url.pathname.startsWith(prefix + "/")) {
          if (
            url.pathname.startsWith("/api/") ||
            url.pathname.startsWith("/__e2e__/")
          )
            return fail();
          return route.continue();
        }
        if (state.offline) return route.abort("failed");
        const path = url.pathname.slice(prefix.length);
        const reply = (json: unknown, status = 200) =>
          route.fulfill({ status, json });
        const bearer = req.headers().authorization;
        if (method === "POST" && path === "/auth/login") {
          if (bearer) return fail();
          const form = new URLSearchParams(req.postData() ?? "");
          return form.get("username") === user.username &&
            form.get("password") === password
            ? reply(session)
            : reply({ detail: "Incorrect username or password" }, 401);
        }
        if (method === "POST" && path === "/users/") {
          const input = req.postDataJSON();
          if (
            bearer ||
            input.email !== user.email ||
            input.username !== user.username ||
            input.fullname !== user.fullname ||
            input.password !== password
          )
            return fail();
          return reply(session, 201);
        }
        if (state.expired || bearer !== "Bearer " + session.access_token)
          return reply({ detail: "Authentication required." }, 401);
        if (method === "GET" && path === "/users/" + user.id)
          return reply(user);
        if (path === "/tasks/" && method === "GET") return reply(state.tasks);
        if (path === "/tasks/" && method === "POST") {
          const input = req.postDataJSON();
          const row: BackendTask = {
            id: String(nextId++),
            user_id: user.id,
            title: input.title,
            description: input.description ?? null,
            priority: input.priority ?? "MEDIUM",
            due_at: input.due_at ?? null,
            created_at: new Date().toISOString(),
            status: "PENDING",
            started_at: null,
            completed_at: null,
          };
          state.tasks.push(row);
          return reply(row, 201);
        }
        const task = state.tasks.find((t) => path === "/tasks/" + t.id);
        if (task && method === "PATCH") {
          if (state.failNextUpdate) {
            state.failNextUpdate = false;
            return reply({ detail: "Update failed" }, 503);
          }
          const changes = req.postDataJSON();
          // The current backend ignores a null deadline on PATCH.
          if (changes.due_at === null) delete changes.due_at;
          Object.assign(task, changes);
          if (task.completed_at && !task.started_at)
            task.started_at = task.completed_at;
          task.status = task.completed_at
            ? "COMPLETED"
            : task.started_at
              ? "IN_PROGRESS"
              : "PENDING";
          return reply(task);
        }
        if (task && method === "DELETE") {
          state.tasks = state.tasks.filter((t) => t.id !== task.id);
          return reply({
            task_id: task.id,
            message: "Task deleted successfully",
          });
        }
        return fail();
      });
      await use(state);
      expect(
        unexpected,
        "Unexpected requests outside the mock API contract",
      ).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };
