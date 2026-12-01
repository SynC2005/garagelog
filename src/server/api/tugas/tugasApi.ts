"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  addProgressUpdate,
  completeTaskStage,
} from "@/server/services/tugas/tugasService";
import { requireActionPermission } from "@/server/services/auth/rbacService";
import { ApiResponse } from "@/types/api";
import { JenisPembaruan } from "@prisma/client";

const addProgressSchema = z.object({
  tahapPesananId: z.number().int().positive(),
  jenis: z.nativeEnum(JenisPembaruan),
  catatan: z.string().trim().min(1, "Catatan progres wajib diisi.").max(2000),
  fotoUrls: z
    .array(z.string().trim().regex(/^https?:\/\/\S+$/i, "URL foto tidak valid."))
    .max(10, "Maksimal 10 foto per pembaruan.")
    .optional(),
});

export async function addProgressUpdateAction(data: {
  tahapPesananId: number;
  jenis: JenisPembaruan;
  catatan: string;
  dibuatOlehId: number;
  fotoUrls?: string[];
}): Promise<ApiResponse<any>> {
  try {
    const actor = await requireActionPermission("tugas", "kelola");
    const parsed = addProgressSchema.parse({
      tahapPesananId: data.tahapPesananId,
      jenis: data.jenis,
      catatan: data.catatan,
      fotoUrls: data.fotoUrls,
    });
    const update = await addProgressUpdate({
      tahapPesananId: parsed.tahapPesananId,
      jenis: parsed.jenis,
      catatan: parsed.catatan,
      fotoUrls: parsed.fotoUrls,
      dibuatOlehId: actor.id,
      actor: { id: actor.id, peran: actor.peran },
    });
    revalidatePath("/tugas");
    revalidatePath("/dashboard");
    return { success: true, data: update };
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menyimpan pembaruan progres.";
    return { success: false, error: message };
  }
}

export async function completeTaskStageAction(
  tahapPesananId: number
): Promise<ApiResponse<any>> {
  try {
    const actor = await requireActionPermission("tugas", "kelola");
    const res = await completeTaskStage(tahapPesananId, {
      id: actor.id,
      peran: actor.peran,
    });
    revalidatePath("/tugas");
    revalidatePath("/dashboard");
    revalidatePath("/pesanan");
    return { success: true, data: res };
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menyelesaikan tahap pengerjaan.";
    return { success: false, error: message };
  }
}
