import { useQueryClient } from "@tanstack/react-query";
import { File, UploadType } from "expo-file-system";
import * as Haptics from "expo-haptics";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { ApiError, apiRequest } from "@/lib/api";
import { FORMAT_LABEL } from "@/lib/community-names";
import type { ReelFormat, ReelTopic } from "@/lib/reels";

export type UploadJob = {
  kind: "image" | "video";
  format: ReelFormat;
  uri: string;
  contentType: string;
  sizeBytes: number;
  aspectRatio: number;
  durationMs?: number;
  caption: string;
  topic: ReelTopic;
  productHandles: string[];
};

export type UploadPhase =
  "idle" | "preparing" | "uploading" | "finishing" | "done" | "error";

export type UploadState = {
  phase: UploadPhase;
  /** 0 to 1 across the whole post: reserving it, sending the file, publishing. */
  progress: number;
  kind: "image" | "video" | null;
  thumbnailUri: string | null;
  message: string | null;
};

type UploadApi = UploadState & {
  /** Starts posting in the background and returns at once, like Instagram. False while another post is still going. */
  start: (job: UploadJob) => boolean;
  retry: () => void;
  dismiss: () => void;
};

const IDLE: UploadState = {
  phase: "idle",
  progress: 0,
  kind: null,
  thumbnailUri: null,
  message: null,
};
const UploadContext = createContext<UploadApi | null>(null);

export function useUpload(): UploadApi {
  const value = useContext(UploadContext);
  if (!value) throw new Error("useUpload must be used inside UploadProvider");
  return value;
}

type Created = {
  id: string;
  upload: { uploadUrl: string; headers: Record<string, string> };
};

/** The file is considered stuck when no byte has moved for this long (a dropped or switched network). */
const STALL_MS = 30_000;

class StalledError extends Error {
  constructor() {
    super(
      "The connection dropped while posting. Check your internet and tap Retry.",
    );
    this.name = "StalledError";
  }
}

function describe(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 0 || error.code === "network_error")
      return "No connection. Check your internet and tap Retry.";
    if (error.status === 404 || error.code === "reels_not_configured")
      return "Posting isn't switched on for this server yet.";
    if (error.status === 429) return error.message;
    if (error.fields?.length)
      return error.fields.map((f) => f.message).join(" ");
    return error.message;
  }
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

/**
 * Sends the file and rejects when it stops moving. The native transfer cannot be cancelled from here, so it is raced
 * against a watchdog that reports a stall; a late result of the abandoned transfer is simply ignored.
 */
function uploadWithWatchdog(
  current: UploadJob,
  created: Created,
  onProgress: (fraction: number) => void,
): Promise<{ status: number }> {
  return new Promise((resolve, reject) => {
    let lastMove = Date.now();
    let finished = false;
    const watchdog = setInterval(() => {
      if (!finished && Date.now() - lastMove > STALL_MS) {
        finished = true;
        clearInterval(watchdog);
        reject(new StalledError());
      }
    }, 3000);
    new File(current.uri)
      .upload(created.upload.uploadUrl, {
        httpMethod: "PUT",
        uploadType: UploadType.BINARY_CONTENT,
        headers: created.upload.headers,
        mimeType: current.contentType,
        onProgress: ({ bytesSent, totalBytes }) => {
          lastMove = Date.now();
          onProgress(totalBytes > 0 ? Math.min(1, bytesSent / totalBytes) : 0);
        },
      })
      .then((result) => {
        if (finished) return;
        finished = true;
        clearInterval(watchdog);
        resolve(result);
      })
      .catch((error: unknown) => {
        if (finished) return;
        finished = true;
        clearInterval(watchdog);
        reject(
          error instanceof Error
            ? error
            : new Error("The upload didn't go through. Please try again."),
        );
      });
  });
}

/**
 * Owns the one post that is being sent. The create screen hands over the picked file and goes away; this keeps working
 * while the person browses, so the progress bar (UploadBanner) can show on every screen.
 *
 * A post goes through three steps (reserve, send the file, publish) and remembers how far it got, so Retry carries on
 * from the failed step instead of starting over: it never reserves a second post, and a file that already arrived is
 * not sent again.
 */
export function UploadProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [state, setState] = useState<UploadState>(IDLE);
  const job = useRef<UploadJob | null>(null);
  const progressOf = useRef<{ created: Created | null; sent: boolean }>({
    created: null,
    sent: false,
  });
  const running = useRef(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  const discard = useCallback((created: Created | null) => {
    // An abandoned reservation is removed so it cannot count against the person or linger; failure to do so is harmless.
    if (created)
      void apiRequest<void>(`/api/reels/${created.id}`, {
        method: "DELETE",
      }).catch(() => undefined);
  }, []);

  const reserve = useCallback(async (current: UploadJob): Promise<Created> => {
    return apiRequest<Created>("/api/reels", {
      method: "POST",
      json: {
        kind: current.kind,
        format: current.format,
        contentType: current.contentType,
        sizeBytes: current.sizeBytes,
        aspectRatio: current.aspectRatio,
        ...(current.kind === "video" && current.durationMs !== undefined
          ? { durationMs: current.durationMs }
          : {}),
        caption: current.caption,
        topic: current.topic,
        productHandles: current.productHandles,
      },
    });
  }, []);

  const publish = useCallback(async (created: Created): Promise<void> => {
    await apiRequest(`/api/reels/${created.id}/complete`, { method: "POST" });
  }, []);

  const run = useCallback(
    async (current: UploadJob, fresh: boolean) => {
      running.current = true;
      if (hideTimer.current) clearTimeout(hideTimer.current);
      const memory = progressOf.current;
      setState({
        phase: "preparing",
        progress: 0.04,
        kind: current.kind,
        thumbnailUri: current.kind === "image" ? current.uri : null,
        message: null,
      });
      try {
        if (fresh) {
          memory.created = null;
          memory.sent = false;
        }
        let created = memory.created;
        if (!created) {
          created = await reserve(current);
          memory.created = created;
          memory.sent = false;
        }

        if (!memory.sent) {
          setState((s) => ({ ...s, phase: "uploading", progress: 0.1 }));
          // The phone streams the file straight from storage to the server and reports how much has been sent.
          const sent = await uploadWithWatchdog(current, created, (fraction) =>
            setState((s) =>
              s.phase === "uploading"
                ? { ...s, progress: 0.1 + fraction * 0.8 }
                : s,
            ),
          );
          // 409 means a previous, interrupted attempt already put the file there: carry on and publish it.
          if ((sent.status < 200 || sent.status >= 300) && sent.status !== 409)
            throw new Error("The upload didn't go through. Please try again.");
          memory.sent = true;
        }

        setState((s) => ({ ...s, phase: "finishing", progress: 0.95 }));
        try {
          await publish(created);
        } catch (error) {
          // The reservation is gone or its file never arrived: start over once with a fresh one.
          if (
            error instanceof ApiError &&
            (error.code === "upload_missing" || error.code === "reel_not_found")
          ) {
            discard(created);
            memory.created = null;
            memory.sent = false;
            throw new Error(
              "The upload didn't finish. Tap Retry to send it again.",
            );
          }
          throw error;
        }

        memory.created = null;
        memory.sent = false;
        for (const key of [
          "reels",
          "reels-mine",
          "reel-author",
          "reel",
          "stories",
        ])
          void client.invalidateQueries({ queryKey: [key] });
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        );
        setState((s) => ({
          ...s,
          phase: "done",
          progress: 1,
          message:
            current.format === "post"
              ? `Your ${FORMAT_LABEL.post} is live.`
              : `Your ${FORMAT_LABEL[current.format]} is live. It disappears in 24 hours.`,
        }));
        hideTimer.current = setTimeout(() => setState(IDLE), 5000);
        job.current = null;
      } catch (error) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setState((s) => ({ ...s, phase: "error", message: describe(error) }));
      } finally {
        running.current = false;
      }
    },
    [client, reserve, publish, discard],
  );

  const start = useCallback(
    (next: UploadJob) => {
      if (running.current) return false;
      job.current = next;
      void run(next, true);
      return true;
    },
    [run],
  );

  const retry = useCallback(() => {
    if (job.current && !running.current) void run(job.current, false);
  }, [run]);

  const dismiss = useCallback(() => {
    if (running.current) return;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    discard(progressOf.current.created);
    progressOf.current = { created: null, sent: false };
    job.current = null;
    setState(IDLE);
  }, [discard]);

  const value = useMemo(
    () => ({ ...state, start, retry, dismiss }),
    [state, start, retry, dismiss],
  );
  return (
    <UploadContext.Provider value={value}>{children}</UploadContext.Provider>
  );
}
