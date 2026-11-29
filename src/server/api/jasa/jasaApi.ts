"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  createService,
  updateService,
} from "@/server/services/jasa/jasaService";
import { requireActionPermission } from "@/server/services/auth/rbacService";
import type { ApiResponse } from "@/types/api";
import type { ServiceCatalogItem, ServiceMaterialItem } from "@/lib/servicePricing";

const serviceMaterialSchema = z.object({
  sukuCadangId: z.number().int().positive().nullable().optional(),
  nama: z.string().trim().min(1, "Nama bahan wajib diisi.").max(120),
  jumlah: z.number().int().min(1, "Jumlah minimal 1.").max(10000),
  hargaSatuan: z.number().min(0, "Harga satuan tidak boleh negatif."),
});

const serviceUpsertSchema = z.object({
  nama: z.string().trim().min(1, "Nama jasa wajib diisi.").max(120),
  deskripsi: z.string().trim().max(500).optional(),
  biayaJasa: z.number().min(0, "Harga jasa tidak boleh kurang dari 0."),
  materials: z.array(serviceMaterialSchema),
});

export async function createServiceAction(data: {
  nama: string;
  deskripsi?: string;
  biayaJasa: number;
  materials: ServiceMaterialItem[];
}): Promise<ApiResponse<ServiceCatalogItem>> {
  try {
    await requireActionPermission("jasa", "kelola");
    const parsed = serviceUpsertSchema.parse(data);
    const service = await createService({
      nama: parsed.nama,
      deskripsi: parsed.deskripsi,
      biayaJasa: parsed.biayaJasa,
      materials: parsed.materials.map((m) => ({
        sukuCadangId: m.sukuCadangId ?? null,
        nama: m.nama,
        jumlah: m.jumlah,
        hargaSatuan: m.hargaSatuan,
      })),
    });
    revalidatePath("/jasa");
    revalidatePath("/pesanan/buat");
    return {
      success: true,
      data: service,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal menambah jasa.",
    };
  }
}

export async function updateServiceAction(
  id: number,
  data: {
    nama: string;
    deskripsi?: string;
    biayaJasa: number;
    materials: ServiceMaterialItem[];
  }
): Promise<ApiResponse<ServiceCatalogItem>> {
  try {
    await requireActionPermission("jasa", "kelola");
    const parsed = serviceUpsertSchema.parse(data);
    const service = await updateService(id, {
      nama: parsed.nama,
      deskripsi: parsed.deskripsi,
      biayaJasa: parsed.biayaJasa,
      materials: parsed.materials.map((m) => ({
        sukuCadangId: m.sukuCadangId ?? null,
        nama: m.nama,
        jumlah: m.jumlah,
        hargaSatuan: m.hargaSatuan,
      })),
    });
    revalidatePath("/jasa");
    revalidatePath("/pesanan/buat");
    return {
      success: true,
      data: service,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengubah jasa.",
    };
  }
}
