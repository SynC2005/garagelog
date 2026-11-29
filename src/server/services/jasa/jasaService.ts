import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import {
  calculateServicePriceBreakdown,
  type ServiceCatalogItem,
  type ServiceMaterialItem,
} from "@/lib/servicePricing";
import { ensureDefaultMarginConfig } from "@/server/services/pengaturan/marginService";

type JasaWithMaterials = Prisma.JasaGetPayload<{
  include: { bahanJasa: true };
}>;

function toServiceCatalogItem(service: JasaWithMaterials): ServiceCatalogItem {
  return {
    id: service.id,
    nama: service.nama,
    deskripsi: service.deskripsi,
    biaya_jasa: Number(service.biaya_jasa),
    harga_dasar: Number(service.harga_dasar),
    bahanJasa: service.bahanJasa.map((b) => ({
      id: b.id,
      sukuCadangId: b.sukuCadangId,
      nama: b.nama,
      jumlah: b.jumlah,
      harga_satuan: Number(b.harga_satuan),
    })),
  };
}

export interface UpsertServiceInput {
  nama: string;
  deskripsi?: string;
  biayaJasa: number;
  materials: ServiceMaterialItem[];
}

interface ResolvedMaterialRow {
  sukuCadangId: number | null;
  nama: string;
  jumlah: number;
  harga_satuan: number;
}

async function resolveMaterialsForService(
  tx: Prisma.TransactionClient,
  rawMaterials: ServiceMaterialItem[]
): Promise<ResolvedMaterialRow[]> {
  const stockIds = Array.from(
    new Set(
      rawMaterials
        .map((m) => m.sukuCadangId)
        .filter((id): id is number => typeof id === "number" && id > 0)
    )
  );

  const stockItems =
    stockIds.length > 0
      ? await tx.sukuCadang.findMany({
          where: { id: { in: stockIds } },
          select: { id: true, nama: true, harga_jual: true },
        })
      : [];
  const stockMap = new Map(stockItems.map((item) => [item.id, item]));

  const resolved: ResolvedMaterialRow[] = [];
  for (const item of rawMaterials) {
    const qty = Math.round(Number(item.jumlah) || 0);
    if (qty <= 0) {
      throw new Error("Jumlah barang/bahan yang dipakai minimal 1.");
    }

    if (item.sukuCadangId && item.sukuCadangId > 0) {
      const part = stockMap.get(item.sukuCadangId);
      if (!part) {
        throw new Error(
          `Barang stok dengan ID ${item.sukuCadangId} tidak ditemukan.`
        );
      }
      resolved.push({
        sukuCadangId: part.id,
        nama: part.nama,
        jumlah: qty,
        harga_satuan: Number(part.harga_jual),
      });
    } else {
      const cleanName = item.nama.trim();
      const unitPrice = Number(item.hargaSatuan);
      if (!cleanName) {
        throw new Error("Nama bahan tambahan tidak boleh kosong.");
      }
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        throw new Error(`Harga bahan "${cleanName}" tidak valid.`);
      }
      resolved.push({
        sukuCadangId: null,
        nama: cleanName,
        jumlah: qty,
        harga_satuan: unitPrice,
      });
    }
  }

  return resolved;
}

export async function getServices(search?: string) {
  const where: Prisma.JasaWhereInput = search
    ? {
        OR: [
          { nama: { contains: search, mode: "insensitive" } },
          { deskripsi: { contains: search, mode: "insensitive" } },
        ],
      }
    : {};

  const services = await prisma.jasa.findMany({
    where,
    orderBy: { nama: "asc" },
    include: {
      bahanJasa: {
        orderBy: { id: "asc" },
      },
    },
  });

  return services.map(toServiceCatalogItem);
}

export async function createService(data: UpsertServiceInput) {
  const cleanName = data.nama.trim();
  const cleanDesc = data.deskripsi?.trim() || null;
  const biayaJasa = Number(data.biayaJasa);

  if (!cleanName) throw new Error("Nama jasa wajib diisi.");
  if (!Number.isFinite(biayaJasa) || biayaJasa < 0) {
    throw new Error("Harga jasa tidak boleh kurang dari 0.");
  }

  return await prisma.$transaction(async (tx) => {
    const resolvedMaterials = await resolveMaterialsForService(
      tx,
      data.materials
    );
    const marginPersen = await ensureDefaultMarginConfig(tx);
    const breakdown = calculateServicePriceBreakdown({
      materials: resolvedMaterials.map((m) => ({
        jumlah: m.jumlah,
        hargaSatuan: m.harga_satuan,
      })),
      biayaJasa,
      marginPersen,
    });

    const created = await tx.jasa.create({
      data: {
        nama: cleanName,
        deskripsi: cleanDesc,
        biaya_jasa: biayaJasa,
        harga_dasar: breakdown.hargaAkhir,
        bahanJasa: {
          create: resolvedMaterials,
        },
      },
      include: {
        bahanJasa: {
          orderBy: { id: "asc" },
        },
      },
    });

    return toServiceCatalogItem(created);
  });
}

export async function updateService(id: number, data: UpsertServiceInput) {
  const cleanName = data.nama.trim();
  const cleanDesc = data.deskripsi?.trim() || null;
  const biayaJasa = Number(data.biayaJasa);

  if (!cleanName) throw new Error("Nama jasa wajib diisi.");
  if (!Number.isFinite(biayaJasa) || biayaJasa < 0) {
    throw new Error("Harga jasa tidak boleh kurang dari 0.");
  }

  return await prisma.$transaction(async (tx) => {
    const existing = await tx.jasa.findUnique({ where: { id } });
    if (!existing) {
      throw new Error("Data jasa tidak ditemukan.");
    }

    const resolvedMaterials = await resolveMaterialsForService(
      tx,
      data.materials
    );
    const marginPersen = await ensureDefaultMarginConfig(tx);
    const breakdown = calculateServicePriceBreakdown({
      materials: resolvedMaterials.map((m) => ({
        jumlah: m.jumlah,
        hargaSatuan: m.harga_satuan,
      })),
      biayaJasa,
      marginPersen,
    });

    await tx.bahanJasa.deleteMany({ where: { jasaId: id } });

    const updated = await tx.jasa.update({
      where: { id },
      data: {
        nama: cleanName,
        deskripsi: cleanDesc,
        biaya_jasa: biayaJasa,
        harga_dasar: breakdown.hargaAkhir,
        bahanJasa: {
          create: resolvedMaterials,
        },
      },
      include: {
        bahanJasa: {
          orderBy: { id: "asc" },
        },
      },
    });

    return toServiceCatalogItem(updated);
  });
}
