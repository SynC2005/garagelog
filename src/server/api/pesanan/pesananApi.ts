"use server";

import { revalidatePath } from "next/cache";
import {
  createOrder,
  approveAndStartOrder,
  assignMechanicToOrder,
  getOrderByCode,
  recordPayment,
} from "@/server/services/pesanan/pesananService";
import { requireActionPermission } from "@/server/services/auth/rbacService";
import { serializeDecimals } from "@/utils/serialize";
import { z } from "zod";
import { ApiResponse } from "@/types/api";
import { MetodePembayaran } from "@prisma/client";

const customOrderServiceSchema = z.object({
  nama: z
    .string()
    .trim()
    .min(1, "Nama paket jasa kustom wajib diisi.")
    .max(150, "Nama paket jasa kustom maksimal 150 karakter."),
  harga: z.number().min(0, "Harga jasa kustom tidak boleh negatif."),
  catatan: z.string().trim().max(300).optional(),
});

export interface CustomOrderServiceInput {
  nama: string;
  harga: number;
  catatan?: string;
}

export async function createOrderAction(data: {
  pelangganId: number;
  kendaraanId: number;
  dibuatOlehId: number;
  montirId?: number | null;
  perkiraanSelesai?: string;
  catatan?: string;
  jasaIds: number[];
  customJasa?: CustomOrderServiceInput[];
  sukuCadang?: { sukuCadangId: number; jumlah: number; harga: number }[];
  tahapIds: number[];
}): Promise<ApiResponse<any>> {
  try {
    const actor = await requireActionPermission("pesanan", "kelola");
    const parsedCustomJasa = z
      .array(customOrderServiceSchema)
      .optional()
      .parse(data.customJasa);
    const order = await createOrder({
      ...data,
      customJasa: parsedCustomJasa,
      dibuatOlehId: actor.id,
      perkiraanSelesai: data.perkiraanSelesai
        ? new Date(data.perkiraanSelesai)
        : undefined,
    });
    revalidatePath("/pesanan");
    revalidatePath("/tugas");
    revalidatePath("/dashboard");
    return { success: true, data: serializeDecimals(order) };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Gagal membuat pesanan.";
    return { success: false, error: message };
  }
}

export async function assignOrderMechanicAction(
  pesananId: number,
  montirId: number | null
): Promise<ApiResponse<any>> {
  try {
    await requireActionPermission("pesanan", "kelola");
    const result = await assignMechanicToOrder(pesananId, montirId);
    revalidatePath("/pesanan");
    revalidatePath(`/pesanan/${result.kode_pesanan}`);
    revalidatePath("/tugas");
    revalidatePath("/dashboard");
    return { success: true, data: result };
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menugaskan montir ke pesanan.";
    return { success: false, error: message };
  }
}

export async function approveOrderAction(
  pesananId: number
): Promise<ApiResponse<any>> {
  try {
    await requireActionPermission("pesanan", "kelola");
    const updated = await approveAndStartOrder(pesananId);
    revalidatePath("/pesanan");
    revalidatePath(`/pesanan/${updated.kode_pesanan}`);
    revalidatePath("/stok");
    revalidatePath("/dashboard");
    revalidatePath("/tugas");
    return { success: true, data: serializeDecimals(updated) };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Gagal menyetujui pesanan.";
    return { success: false, error: message };
  }
}

export async function recordPaymentAction(data: {
  pesananId: number;
  jumlah: number;
  metode: MetodePembayaran;
  dicatatOlehId: number;
}): Promise<ApiResponse<any>> {
  try {
    const actor = await requireActionPermission("pembayaran", "kelola");
    const payment = await recordPayment({
      ...data,
      dicatatOlehId: actor.id,
    });
    revalidatePath("/pesanan");
    return { success: true, data: serializeDecimals(payment) };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Gagal mencatat pembayaran.";
    return { success: false, error: message };
  }
}

export async function getOrderByCodeAction(
  kode: string
): Promise<ApiResponse<any>> {
  try {
    await requireActionPermission("pesanan", "akses");
    const order = await getOrderByCode(kode);
    if (!order) return { success: false, error: "Pesanan tidak ditemukan." };
    return { success: true, data: serializeDecimals(order) };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Gagal mengambil detail pesanan.";
    return { success: false, error: message };
  }
}
