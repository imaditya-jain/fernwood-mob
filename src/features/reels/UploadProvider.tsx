import { useQueryClient } from "@tanstack/react-query";
import { File, UploadType } from "expo-file-system";
import * as Haptics from "expo-haptics";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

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

export type UploadPhase = "idle" | "preparing" | "uploading" | "finishing" | "done" | "error";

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

const IDLE: UploadState = { phase: "idle", progress: 0, kind: null, thumbnailUri: null, message: null };
const UploadContext = createContext<UploadApi | null>(null);

export function useUpload(): UploadApi {
  const value = useContext(UploadContext);
  if (!value) throw new Error("useUpload must be used inside UploadProvider");
  return value;
}

type Created = { id: string; upload: { uploadUrl: string; headers: Record<string, string> } };

function describe(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 404 || error.code === "reels_not_configured") return "Posting isn't switched on for this server yet.";
    if (error.status === 429) return "You've reached today's posting limit. Please try again tomorrow.";
    if (error.fields?.length) return error.fields.map((f) => f.message).join(" ");
    return error.message;
  }
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

/**
 * Owns the one post that is being sent. The create screen hands over the picked file and goes away; this keeps working
 * while the person browses, so the progress bar (UploadBanner) can show on every screen.
 */
export function UploadProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [state, setState] = useState<UploadState>(IDLE);
  const job = useRef<UploadJob | null>(null);
  const running = useRef(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  }, []);

  const run = useCallback(
    async (current: UploadJob) => {
      running.current = true;
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setState({ phase: "preparing", progress: 0.04, kind: current.kind, thumbnailUri: current.kind === "image" ? current.uri : null, message: null });
      try {
        const created = await apiRequest<Created>("/api/reels", {
          method: "POST",
          json: {
            kind: current.kind,
            format: current.format,
            contentType: current.contentType,
            sizeBytes: current.sizeBytes,
            aspectRatio: current.aspectRatio,
            ...(current.kind === "video" && current.durationMs !== undefined ? { durationMs: current.durationMs } : {}),
            caption: current.caption,
            topic: current.topic,
            productHandles: current.productHandles,
          },
        });
        setState((s) => ({ ...s, phase: "uploading", progress: 0.1 }));
        // The phone streams the file straight from storage to the server and reports how much has been sent.
        const sent = await new File(current.uri).upload(created.upload.uploadUrl, {
          httpMethod: "PUT",
          uploadType: UploadType.BINARY_CONTENT,
          headers: created.upload.headers,
          mimeType: current.contentType,
          onProgress: ({ bytesSent, totalBytes }) => {
            const fraction = totalBytes > 0 ? Math.min(1, bytesSent / totalBytes) : 0;
            setState((s) => (s.phase === "uploading" ? { ...s, progress: 0.1 + fraction * 0.8 } : s));
          },
        });
        if (sent.status < 200 || sent.status >= 300) throw new Error("The upload didn't go through. Please try again.");
        setState((s) => ({ ...s, phase: "finishing", progress: 0.95 }));
        await apiRequest(`/api/reels/${created.id}/complete`, { method: "POST" });
        void client.invalidateQueries({ queryKey: ["reels"] });
        void client.invalidateQueries({ queryKey: ["reels-mine"] });
        void client.invalidateQueries({ queryKey: ["reel-author"] });
        void client.invalidateQueries({ queryKey: ["reel"] });
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setState((s) => ({ ...s, phase: "done", progress: 1, message: current.format === "post" ? `Your ${FORMAT_LABEL.post} is live.` : `Your ${FORMAT_LABEL[current.format]} is live. It disappears in 24 hours.` }));
        hideTimer.current = setTimeout(() => setState(IDLE), 5000);
        job.current = null;
      } catch (error) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setState((s) => ({ ...s, phase: "error", message: describe(error) }));
      } finally {
        running.current = false;
      }
    },
    [client],
  );

  const start = useCallback(
    (next: UploadJob) => {
      if (running.current) return false;
      job.current = next;
      void run(next);
      return true;
    },
    [run],
  );

  const retry = useCallback(() => {
    if (job.current && !running.current) void run(job.current);
  }, [run]);

  const dismiss = useCallback(() => {
    if (running.current) return;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    job.current = null;
    setState(IDLE);
  }, []);

  const value = useMemo(() => ({ ...state, start, retry, dismiss }), [state, start, retry, dismiss]);
  return <UploadContext.Provider value={value}>{children}</UploadContext.Provider>;
}
