import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import {
  calculateServicePriceBreakdown,
  DEFAULT_MARGIN_PERSEN,
} from "@/lib/servicePricing";

type DbClient = Prisma.TransactionClient | typeof prisma;

export async function ensureDefaultMarginConfig(db: DbClient = prisma): Promise<number> {
  const existing = await db.konfigurasiBengkel.findUnique({
    where: { id: 1 },
  });
  if (existing) return Number(existing.margin_jasa_persen);

  const created = await db.konfigurasiBengkel.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      margin_jasa_persen: DEFAULT_MARGIN_PERSEN,
    },
  });
  return Number(created.margin_jasa_persen);
}

export async function getWorkshopMargin(): Promise<number> {
  return await ensureDefaultMarginConfig(prisma);
}

/**
 * Perbarui persentase margin keuntungan jasa dan hitung ulang seluruh tarif katalog jasa
 */
export async function updateWorkshopMargin(marginPersen: number): Promise<{
  marginPersen: number;
  updatedServicesCount: number;
}> {
  if (
    !Number.isFinite(marginPersen) ||
    marginPersen < 0 ||
    marginPersen > 500
  ) {
    throw new Error("Persentase margin harus berada di antara 0% dan 500%.");
  }

  const normalizedMargin = Math.round(marginPersen * 100) / 100;

  return await prisma.$transaction(async (tx) => {
    await tx.konfigurasiBengkel.upsert({
      where: { id: 1 },
      update: { margin_jasa_persen: normalizedMargin },
      create: { id: 1, margin_jasa_persen: normalizedMargin },
    });

    const allServices = await tx.jasa.findMany({
      include: { bahanJasa: true },
    });

    for (const jasa of allServices) {
      const breakdown = calculateServicePriceBreakdown({
        materials: jasa.bahanJasa.map((b) => ({
          jumlah: b.jumlah,
          hargaSatuan: Number(b.harga_satuan),
        })),
        biayaJasa: Number(jasa.biaya_jasa),
        marginPersen: normalizedMargin,
      });

      await tx.jasa.update({
        where: { id: jasa.id },
        data: { harga_dasar: breakdown.hargaAkhir },
      });
    }

    return {
      marginPersen: normalizedMargin,
      updatedServicesCount: allServices.length,
    };
  });
}

