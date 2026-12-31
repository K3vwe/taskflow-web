// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTasks } from "@/hooks/useTasks";
import { tasksApi } from "@/lib/tasks";
import { ApiError } from "@/lib/api";
import type { Task } from "@/types/taskType";

vi.mock("@/lib/tasks", () => ({
  tasksApi: {
    getTasks: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
  },
}));
const api = vi.mocked(tasksApi);
const draft = {
  title: "Review logs",
  description: "",
  priority: "medium",
  dueDate: "",
  dueTime: "",
} as const;
const first: Task = {
  ...draft,
  id: "1",
  createdAt: "2027-01-01T10:00:00Z",
  status: "pending",
};
const second: Task = { ...first, id: "2", title: "Check backups" };
const running: Task = {
  ...first,
  status: "in_progress",
  startedAt: "2027-01-01T11:00:00Z",
};
const done: Task = {
  ...running,
  status: "completed",
  completedAt: "2027-01-01T12:00:00Z",
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (cause: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(() => {
  cleanup();
});

async function loaded(...rows: Task[]) {
  api.getTasks.mockResolvedValueOnce(rows);
  const { result } = renderHook(useTasks);
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.loadError).toBe("");
  return result;
}

describe("workspace loading", () => {
  it("shows loading until the list arrives", async () => {
    const load = deferred<Task[]>();
    api.getTasks.mockReturnValueOnce(load.promise);
    const { result } = renderHook(useTasks);
    expect(result.current.loading).toBe(true);
    await act(async () => {
      load.resolve([first, second]);
    });
    expect(result.current.tasks).toEqual([first, second]);
    expect(result.current.loading).toBe(false);
  });

  it("shows a safe message after a network failure and clears it on retry", async () => {
    const retry = deferred<Task[]>();
    api.getTasks
      .mockRejectedValueOnce(new Error("network details"))
      .mockReturnValueOnce(retry.promise);
    const { result } = renderHook(useTasks);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.loadError).toBe("Could not load your tasks.");
    act(() => result.current.retry());
    expect(result.current.loading).toBe(true);
    expect(result.current.loadError).toBe("");
    await act(async () => {
      retry.resolve([second]);
    });
    expect(result.current.tasks).toEqual([second]);
    expect(api.getTasks).toHaveBeenCalledTimes(2);
  });

  for (const outcome of ["success", "failure"] as const) {
    it("ignores late " + outcome + " from a superseded load", async () => {
      const old = deferred<Task[]>();
      api.getTasks
        .mockReturnValueOnce(old.promise)
        .mockResolvedValueOnce([second]);
      const { result } = renderHook(useTasks);
      const signal = api.getTasks.mock.calls[0][0];
      act(() => result.current.retry());
      await waitFor(() => expect(result.current.tasks).toEqual([second]));
      expect(signal?.aborted).toBe(true);
      await act(async () => {
        if (outcome === "success") old.resolve([first]);
        else old.reject(new Error("stale error"));
      });
      expect(result.current.tasks).toEqual([second]);
      expect(result.current.loadError).toBe("");
    });
  }

  it("aborts an in-flight list request on unmount", async () => {
    const load = deferred<Task[]>();
    api.getTasks.mockReturnValueOnce(load.promise);
    const { unmount } = renderHook(useTasks);
    const signal = api.getTasks.mock.calls[0][0];
    expect(signal?.aborted).toBe(false);
    unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => {
      load.resolve([first]);
    });
  });
});

describe("task creation and editing", () => {
  it("rejects a duplicate creation while the first save is pending", async () => {
    const result = await loaded(second);
    const save = deferred<Task>();
    api.createTask.mockReturnValueOnce(save.promise);
    await act(async () => {
      const pending = result.current.create(draft);
      await expect(result.current.create(draft)).resolves.toMatchObject({
        ok: false,
        message: expect.stringMatching(/already in progress/i),
      });
      save.resolve(first);
      await expect(pending).resolves.toEqual({ ok: true });
    });
    expect(api.createTask).toHaveBeenCalledTimes(1);
    expect(result.current.tasks).toEqual([first, second]);
  });

  it("does not invent a task on network failure and releases the create lock", async () => {
    const result = await loaded();
    api.createTask
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(first);
    await act(async () => {
      await expect(result.current.create(draft)).resolves.toMatchObject({
        ok: false,
        message: expect.stringMatching(/unconfirmed/i),
      });
    });
    expect(result.current.tasks).toEqual([]);
    await act(async () => {
      await result.current.create(draft);
    });
    expect(result.current.tasks).toEqual([first]);
  });

  it("skips a save when no fields changed", async () => {
    const result = await loaded(first);
    await act(async () => {
      await expect(result.current.edit({ ...first })).resolves.toEqual({
        ok: true,
      });
    });
    expect(api.updateTask).not.toHaveBeenCalled();
  });

  it("rejects an edit if the original task disappeared", async () => {
    const result = await loaded();
    await expect(result.current.edit(first)).resolves.toMatchObject({
      ok: false,
      message: expect.stringMatching(/no longer available/i),
    });
    expect(api.updateTask).not.toHaveBeenCalled();
  });

  it("sends changed fields only and adopts the server response", async () => {
    const result = await loaded(first, second);
    const changes = {
      title: "Audit",
      description: "Today",
      priority: "high" as const,
    };
    const server = { ...first, ...changes, title: "Audit (saved)" };
    api.updateTask.mockResolvedValueOnce(server);
    await act(async () => {
      await result.current.edit({ ...first, ...changes });
    });
    expect(api.updateTask).toHaveBeenCalledWith(first.id, changes);
    expect(result.current.tasks).toEqual([server, second]);
  });

  it("sends both deadline fields when only the time changes", async () => {
    const original = { ...first, dueDate: "2027-02-01", dueTime: "11:00" };
    const edited = { ...original, dueTime: "14:00" };
    const result = await loaded(original);
    api.updateTask.mockResolvedValueOnce(edited);
    await act(async () => {
      await result.current.edit(edited);
    });
    expect(api.updateTask).toHaveBeenCalledWith(first.id, {
      dueDate: original.dueDate,
      dueTime: "14:00",
    });
  });

  it("blocks unsupported deadline removal before sending a PATCH", async () => {
    const result = await loaded({
      ...first,
      dueDate: "2027-02-01",
      dueTime: "11:00",
    });
    await expect(result.current.edit(first)).resolves.toMatchObject({
      ok: false,
      message: expect.stringMatching(/removing/i),
    });
    expect(api.updateTask).not.toHaveBeenCalled();
  });

  it("returns an API error to the form and keeps the previous task", async () => {
    const result = await loaded(first);
    api.updateTask.mockRejectedValueOnce(new ApiError(409, "Edit conflict"));
    await act(async () => {
      await expect(
        result.current.edit({ ...first, title: "Draft" }),
      ).resolves.toEqual({ ok: false, message: "Edit conflict" });
    });
    expect(result.current.tasks).toEqual([first]);
  });
});

describe("task status and deletion", () => {
  it("shows progress immediately then reconciles with the server timestamp", async () => {
    const result = await loaded(first);
    const save = deferred<Task>();
    api.updateTask.mockReturnValueOnce(save.promise);
    let pending!: Promise<void>;
    act(() => {
      pending = result.current.toggle(first.id);
    });
    expect(result.current.tasks[0].status).toBe("in_progress");
    expect(api.updateTask).toHaveBeenCalledWith(first.id, {
      startedAt: expect.any(String),
    });
    await act(async () => {
      save.resolve(running);
      await pending;
    });
    expect(result.current.tasks).toEqual([running]);
  });

  it("completes and reopens a running task", async () => {
    const result = await loaded(running);
    api.updateTask.mockResolvedValueOnce(done).mockResolvedValueOnce(running);
    await act(async () => {
      await result.current.toggle(first.id);
    });
    expect(result.current.tasks).toEqual([done]);
    expect(api.updateTask).toHaveBeenNthCalledWith(1, first.id, {
      completedAt: expect.any(String),
    });
    await act(async () => {
      await result.current.toggle(first.id);
    });
    expect(api.updateTask).toHaveBeenNthCalledWith(2, first.id, {
      completedAt: null,
    });
    expect(result.current.tasks).toEqual([running]);
  });

  it("rolls back a failed toggle without reverting a different task's edit", async () => {
    const result = await loaded(first, second);
    const save = deferred<Task>();
    const edited = { ...second, title: "Backups verified" };
    api.updateTask
      .mockReturnValueOnce(save.promise)
      .mockResolvedValueOnce(edited);
    let pending!: Promise<void>;
    act(() => {
      pending = result.current.toggle(first.id);
    });
    expect(result.current.tasks[0].status).toBe("in_progress");
    await act(async () => {
      await result.current.edit(edited);
    });
    await act(async () => {
      save.reject(new ApiError(409, "Conflict"));
      await pending;
    });
    expect(result.current.tasks).toEqual([first, edited]);
    expect(result.current.error).toBe("Conflict");
  });

  it("prevents a delete racing a pending toggle of the same task", async () => {
    const result = await loaded(first);
    const save = deferred<Task>();
    api.updateTask.mockReturnValueOnce(save.promise);
    await act(async () => {
      const pending = result.current.toggle(first.id);
      await result.current.remove(first.id);
      save.resolve(running);
      await pending;
    });
    expect(api.deleteTask).not.toHaveBeenCalled();
    expect(result.current.tasks).toEqual([running]);
  });

  it("ignores a toggle for an absent task", async () => {
    const result = await loaded(first);
    await act(async () => {
      await result.current.toggle("missing");
    });
    expect(api.updateTask).not.toHaveBeenCalled();
    expect(result.current.tasks).toEqual([first]);
  });

  it("keeps the row on delete failure and clears the error on successful retry", async () => {
    const result = await loaded(first, second);
    api.deleteTask
      .mockRejectedValueOnce(new ApiError(403, "Delete denied"))
      .mockResolvedValueOnce(undefined);
    await act(async () => {
      await result.current.remove(first.id);
    });
    expect(result.current.tasks).toEqual([first, second]);
    expect(result.current.error).toBe("Delete denied");
    await act(async () => {
      await result.current.remove(first.id);
    });
    expect(result.current.tasks).toEqual([second]);
    expect(result.current.error).toBe("");
  });
});
