import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/AuthProvider";
import { ApiError, apiRequest, apiUpload } from "@/lib/api";
import type { CarePlant, CarePreview } from "@/lib/plant-care";

const KEY = ["care-plants"] as const;

/** The signed-in person's plants with their next watering and feeding dates. */
export function useCarePlants() {
  const { status } = useAuth();
  return useQuery({
    queryKey: KEY,
    enabled: status === "authenticated",
    // A server that does not have plant care yet answers 404: that is "not available", not something to retry.
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 1,
    queryFn: async () => (await apiRequest<{ items: CarePlant[] }>("/api/care/plants")).items,
  });
}

export function useMarkDone() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; action: "watered" | "fed" }) =>
      apiRequest<CarePlant>(`/api/care/plants/${input.id}`, { method: "PATCH", json: { action: input.action } }),
    onSuccess: (plant) =>
      client.setQueryData<CarePlant[]>(KEY, (items) => (items ?? []).map((item) => (item.id === plant.id ? plant : item))),
  });
}

/** Changes a plant's settings (for now: how long its reminders run). */
export function useUpdatePlant() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; remindUntil: string | null }) =>
      apiRequest<CarePlant>(`/api/care/plants/${input.id}`, { method: "PATCH", json: { remindUntil: input.remindUntil } }),
    onSuccess: (plant) =>
      client.setQueryData<CarePlant[]>(KEY, (items) => (items ?? []).map((item) => (item.id === plant.id ? plant : item))),
  });
}

export function useRemovePlant() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/api/care/plants/${id}`, { method: "DELETE" }).then(() => id),
    onSuccess: (id) => client.setQueryData<CarePlant[]>(KEY, (items) => (items ?? []).filter((item) => item.id !== id)),
  });
}

export type SavePlantInput = {
  commonName: string;
  scientificName: string | null;
  nickname: string;
  advice: CarePreview["advice"];
  waterEveryDays: number | null;
  feedEveryDays: number | null;
  lastWatered: string;
  lastFed: string | null;
  /** End of the reminder period (ISO), or `null` for no end. */
  remindUntil: string | null;
  sources: CarePreview["sources"];
  productHandles: { handle: string; reason: string }[];
};

export function useSavePlant() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: SavePlantInput) => apiRequest<CarePlant>("/api/care/plants", { method: "POST", json: input }),
    onSuccess: (plant) => client.setQueryData<CarePlant[]>(KEY, (items) => [plant, ...(items ?? [])]),
  });
}

/** Works out what a plant needs from a photo (already shrunk) and/or a typed name. Nothing is saved yet. */
export function useIdentifyPlant() {
  return useMutation({
    mutationFn: async (input: { photoUri: string | null; name: string }) => {
      const name = input.name.trim();
      if (input.photoUri) {
        return apiUpload<CarePreview>("/api/care/identify", input.photoUri, {
          fieldName: "photo",
          mimeType: "image/jpeg",
          parameters: name ? { name } : {},
        });
      }
      const form = new FormData();
      form.set("name", name);
      return apiRequest<CarePreview>("/api/care/identify", { method: "POST", form });
    },
  });
}
