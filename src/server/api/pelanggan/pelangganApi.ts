"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  createCustomer,
  updateCustomer,
  createVehicle,
  updateVehicle,
  createCustomerWithVehicle,
} from "@/server/services/pelanggan/pelangganService";
import { requireActionPermission } from "@/server/services/auth/rbacService";

export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};

export interface QuickCreatedVehicle {
  id: number;
  merek: string;
  model: string;
  tahun: number;
  nomor_polisi: string;
}

export interface QuickCreatedCustomer {
  id: number;
  nama: string;
  telepon: string;
  kendaraan: QuickCreatedVehicle[];
}

const currentMaxVehicleYear = () => new Date().getFullYear() + 1;

const customerWithVehicleSchema = z.object({
  nama: z.string().trim().min(1, "Nama pelanggan wajib diisi.").max(100),
  telepon: z.string().trim().min(5, "Nomor telepon minimal 5 karakter.").max(30),
  merek: z.string().trim().min(1, "Merek kendaraan wajib diisi.").max(60),
  model: z.string().trim().min(1, "Model kendaraan wajib diisi.").max(80),
  tahun: z.number().int().min(1950, "Tahun tidak valid.").max(currentMaxVehicleYear()),
  nomorPolisi: z.string().trim().min(2, "Nomor polisi wajib diisi.").max(20),
});

export async function createCustomerWithVehicleAction(formData: {
  nama: string;
  telepon: string;
  merek: string;
  model: string;
  tahun: number;
  nomorPolisi: string;
}): Promise<ApiResponse<QuickCreatedCustomer>> {
  try {
    await requireActionPermission("pelanggan", "kelola");
    const parsed = customerWithVehicleSchema.parse(formData);
    const created = await createCustomerWithVehicle(parsed);
    revalidatePath("/pelanggan");
    revalidatePath("/pesanan/buat");
    return {
      success: true,
      data: {
        id: created.id,
        nama: created.nama,
        telepon: created.telepon,
        kendaraan: created.kendaraan.map((v) => ({
          id: v.id,
          merek: v.merek,
          model: v.model,
          tahun: v.tahun,
          nomor_polisi: v.nomor_polisi,
        })),
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal mendaftarkan pelanggan dan kendaraan baru.",
    };
  }
}

export async function createCustomerAction(formData: {
  nama: string;
  telepon: string;
}): Promise<ApiResponse<any>> {
  try {
    await requireActionPermission("pelanggan", "kelola");
    const res = await createCustomer(formData);
    revalidatePath("/pelanggan");
    revalidatePath("/pesanan/buat");
    return { success: true, data: res };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || "Gagal membuat data pelanggan.",
    };
  }
}

export async function updateCustomerAction(
  id: number,
  formData: { nama: string; telepon: string }
): Promise<ApiResponse<any>> {
  try {
    await requireActionPermission("pelanggan", "kelola");
    const res = await updateCustomer(id, formData);
    revalidatePath("/pelanggan");
    revalidatePath("/pesanan/buat");
    return { success: true, data: res };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || "Gagal memperbarui data pelanggan.",
    };
  }
}

export async function createVehicleAction(formData: {
  pelangganId: number;
  merek: string;
  model: string;
  tahun: number;
  nomorPolisi: string;
}): Promise<ApiResponse<any>> {
  try {
    await requireActionPermission("pelanggan", "kelola");
    const res = await createVehicle(formData);
    revalidatePath("/pelanggan");
    revalidatePath("/pesanan/buat");
    return { success: true, data: res };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || "Gagal mendaftarkan kendaraan.",
    };
  }
}

export async function updateVehicleAction(
  id: number,
  formData: {
    merek: string;
    model: string;
    tahun: number;
    nomorPolisi: string;
  }
): Promise<ApiResponse<any>> {
  try {
    await requireActionPermission("pelanggan", "kelola");
    const res = await updateVehicle(id, formData);
    revalidatePath("/pelanggan");
    revalidatePath("/pesanan/buat");
    return { success: true, data: res };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || "Gagal memperbarui kendaraan.",
    };
  }
}
