import { prisma } from "@/server/db";
import {
  JenisPergerakanStok,
  MetodePembayaran,
  PeranUser,
  Prisma,
  StatusPesanan,
} from "@prisma/client";

export interface AssignedMechanicSummary {
  id: number;
  nama: string;
  email: string;
}

interface OrderMechanicRow {
  pesanan_id: number;
  montir_id: number | null;
  montir_nama: string | null;
  montir_email: string | null;
}

/**
 * Generate kode pesanan acak dan sulit ditebak (FR-08)
 * Format: PSN-XXXX-XXXX
 */
export function generateOrderCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const part1 = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  const part2 = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `PSN-${part1}-${part2}`;
}

/**
 * Ambil daftar seluruh akun montir yang sedang aktif untuk pilihan penugasan
 */
export async function getActiveMechanics(): Promise<AssignedMechanicSummary[]> {
  return await prisma.user.findMany({
    where: {
      peran: PeranUser.Montir,
      aktif: true,
    },
    select: {
      id: true,
      nama: true,
      email: true,
    },
    orderBy: { nama: "asc" },
  });
}

async function validateActiveMechanic(
  db: Prisma.TransactionClient | typeof prisma,
  montirId: number
): Promise<AssignedMechanicSummary> {
  const user = await db.user.findUnique({
    where: { id: montirId },
    select: { id: true, nama: true, email: true, peran: true, aktif: true },
  });

  if (!user || !user.aktif || user.peran !== PeranUser.Montir) {
    throw new Error("Montir yang dipilih tidak valid atau sudah dinonaktifkan.");
  }

  return { id: user.id, nama: user.nama, email: user.email };
}

/**
 * Lampirkan data montir yang ditugaskan secara seragam menggunakan parameterized query
 * agar tetap tahan terhadap cache global PrismaClient saat HMR dev.
 */
export async function attachAssignedMechanics<T extends { id: number }>(
  orders: T[]
): Promise<
  (T & {
    montir_id: number | null;
    montirDitugaskan: AssignedMechanicSummary | null;
  })[]
> {
  if (orders.length === 0) return [];

  const orderIds = orders.map((o) => o.id);
  const rows = await prisma.$queryRaw<OrderMechanicRow[]>`
    SELECT
      p.id AS pesanan_id,
      p.montir_id,
      u.nama AS montir_nama,
      u.email AS montir_email
    FROM public.pesanan p
    LEFT JOIN public.users u ON u.id = p.montir_id
    WHERE p.id IN (${Prisma.join(orderIds)})
  `;

  const rowMap = new Map(rows.map((r) => [Number(r.pesanan_id), r]));

  return orders.map((order) => {
    const info = rowMap.get(order.id);
    const montirId = info?.montir_id ? Number(info.montir_id) : null;
    const montirDitugaskan =
      montirId && info?.montir_nama
        ? {
            id: montirId,
            nama: info.montir_nama,
            email: info.montir_email || "",
          }
        : null;

    return {
      ...order,
      montir_id: montirId,
      montirDitugaskan,
    };
  });
}

/**
 * Tugaskan atau lepas penugasan montir pada suatu pesanan modifikasi
 */
export async function assignMechanicToOrder(
  pesananId: number,
  montirId: number | null
) {
  const order = await prisma.pesanan.findUnique({
    where: { id: pesananId },
    select: { id: true, kode_pesanan: true },
  });
  if (!order) {
    throw new Error("Pesanan tidak ditemukan.");
  }

  let mechanic: AssignedMechanicSummary | null = null;
  if (montirId !== null) {
    mechanic = await validateActiveMechanic(prisma, montirId);
  }

  await prisma.$executeRaw`
    UPDATE public.pesanan
    SET montir_id = ${montirId}::int,
        updated_at = NOW()::timestamp(3)
    WHERE id = ${pesananId}::int
  `;

  return {
    id: order.id,
    kode_pesanan: order.kode_pesanan,
    montir_id: montirId,
    montirDitugaskan: mechanic,
  };
}

/**
 * Buat pesanan baru lengkap dengan jenis jasa, suku cadang, dan tahapan pengerjaan (FR-07, FR-09, FR-16)
 */
export async function createOrder(data: {
  pelangganId: number;
  kendaraanId: number;
  dibuatOlehId: number;
  montirId?: number | null;
  perkiraanSelesai?: Date;
  catatan?: string;
  jasaIds: number[];
  customJasa?: { nama: string; harga: number; catatan?: string }[];
  sukuCadang?: { sukuCadangId: number; jumlah: number; harga: number }[];
  tahapIds: number[];
}) {
  return await prisma.$transaction(async (tx) => {
    const sparePartsInput = data.sukuCadang ?? [];
    const targetMontirId =
      data.montirId !== undefined && data.montirId !== null
        ? data.montirId
        : null;

    if (targetMontirId !== null) {
      await validateActiveMechanic(tx, targetMontirId);
    }

    const customItems = (data.customJasa ?? []).map((item) => {
      const cleanName = item.nama.trim();
      const price = Number(item.harga);
      if (!cleanName) {
        throw new Error("Nama paket jasa kustom wajib diisi.");
      }
      if (!Number.isFinite(price) || price < 0) {
        throw new Error(`Harga jasa kustom "${cleanName}" tidak valid.`);
      }
      return {
        nama: cleanName,
        harga: Math.round(price),
        catatan: item.catatan?.trim() || null,
      };
    });

    // 1. Ambil detail jasa katalog untuk menghitung estimasi
    const services =
      data.jasaIds.length > 0
        ? await tx.jasa.findMany({
            where: { id: { in: data.jasaIds } },
          })
        : [];

    if (
      services.length === 0 &&
      customItems.length === 0 &&
      sparePartsInput.length === 0
    ) {
      throw new Error(
        "Pilih minimal satu paket jasa atau tambahkan jasa kustom untuk pesanan ini."
      );
    }

    const subtotalCatalogJasa = services.reduce(
      (sum, j) => sum + Number(j.harga_dasar),
      0
    );
    const subtotalCustomJasa = customItems.reduce((sum, cj) => sum + cj.harga, 0);
    const subtotalPart = sparePartsInput.reduce(
      (sum, p) => sum + p.harga * p.jumlah,
      0
    );
    const totalEstimasi = subtotalCatalogJasa + subtotalCustomJasa + subtotalPart;

    // 2. Buat record Pesanan utama
    const kodePesanan = generateOrderCode();
    const order = await tx.pesanan.create({
      data: {
        kode_pesanan: kodePesanan,
        pelangganId: data.pelangganId,
        kendaraanId: data.kendaraanId,
        dibuat_oleh: data.dibuatOlehId,
        estimasi_total: totalEstimasi,
        perkiraan_selesai: data.perkiraanSelesai,
        status: StatusPesanan.Menunggu_Persetujuan,
      },
    });

    if (targetMontirId !== null) {
      await tx.$executeRaw`
        UPDATE public.pesanan
        SET montir_id = ${targetMontirId}::int
        WHERE id = ${order.id}::int
      `;
    }

    // 3. Tambahkan item jasa (katalog + jasa kustom pelanggan)
    const itemJasaPayload = [
      ...services.map((s) => ({
        pesananId: order.id,
        jasaId: s.id,
        nama_kustom: null as string | null,
        harga: s.harga_dasar,
        catatan: data.catatan ?? null,
      })),
      ...customItems.map((cj) => ({
        pesananId: order.id,
        jasaId: null as number | null,
        nama_kustom: cj.nama,
        harga: cj.harga,
        catatan: cj.catatan ?? data.catatan ?? null,
      })),
    ];

    if (itemJasaPayload.length > 0) {
      await tx.itemJasa.createMany({
        data: itemJasaPayload,
      });
    }

    // 4. Tambahkan item suku cadang tambahan jika ada (kompatibilitas historis)
    if (sparePartsInput.length > 0) {
      await tx.itemSukuCadang.createMany({
        data: sparePartsInput.map((p) => ({
          pesananId: order.id,
          sukuCadangId: p.sukuCadangId,
          jumlah: p.jumlah,
          harga: p.harga,
        })),
      });
    }

    // 5. Salin template tahapan terpilih ke TahapPesanan (FR-16)
    const templates = await tx.templateTahap.findMany({
      where: { id: { in: data.tahapIds } },
      orderBy: { urutan: "asc" },
    });

    if (templates.length > 0) {
      for (let i = 0; i < templates.length; i++) {
        const t = templates[i];
        await tx.tahapPesanan.create({
          data: {
            pesananId: order.id,
            nama: t.nama,
            urutan: i + 1,
            wajib_foto: t.wajib_foto,
            status: i === 0 ? "berjalan" : "belum",
          },
        });
      }
    }

    return {
      ...order,
      montir_id: targetMontirId,
    };
  });
}

/**
 * Persetujuan estimasi dan mulai pengerjaan:
 * Memotong stok suku cadang secara otomatis dari bahan yang terdaftar di paket jasa
 * (serta item suku cadang langsung bila ada) dalam transaksi atomik (FR-10, FR-13)
 */
export async function approveAndStartOrder(pesananId: number) {
  return await prisma.$transaction(async (tx) => {
    const order = await tx.pesanan.findUnique({
      where: { id: pesananId },
      include: {
        itemJasa: {
          include: {
            jasa: {
              include: {
                bahanJasa: {
                  include: { sukuCadang: true },
                },
              },
            },
          },
        },
        itemSukuCadang: {
          include: { sukuCadang: true },
        },
      },
    });

    if (!order) throw new Error("Pesanan tidak ditemukan.");
    if (order.status !== StatusPesanan.Menunggu_Persetujuan) {
      throw new Error(
        `Pesanan berstatus ${order.status.replace("_", " ")} dan tidak dapat disetujui ulang.`
      );
    }

    // Kumpulkan dan agregasi kebutuhan stok per sukuCadangId (bahan paket jasa + item langsung)
    const requiredParts = new Map<
      number,
      { nama: string; stok: number; qtyNeeded: number }
    >();

    const accumulatePart = (
      sukuCadangId: number,
      nama: string,
      stok: number,
      qty: number
    ) => {
      if (qty <= 0) return;
      const existing = requiredParts.get(sukuCadangId);
      if (existing) {
        existing.qtyNeeded += qty;
      } else {
        requiredParts.set(sukuCadangId, { nama, stok, qtyNeeded: qty });
      }
    };

    for (const item of order.itemJasa) {
      if (!item.jasa) continue;
      for (const bahan of item.jasa.bahanJasa) {
        if (bahan.sukuCadangId !== null && bahan.sukuCadang) {
          accumulatePart(
            bahan.sukuCadangId,
            bahan.sukuCadang.nama,
            bahan.sukuCadang.stok,
            bahan.jumlah
          );
        }
      }
    }

    for (const item of order.itemSukuCadang) {
      accumulatePart(
        item.sukuCadangId,
        item.sukuCadang.nama,
        item.sukuCadang.stok,
        item.jumlah
      );
    }

    // Validasi ketersediaan stok sebelum dikurangi
    for (const part of requiredParts.values()) {
      if (part.stok < part.qtyNeeded) {
        throw new Error(
          `Stok untuk ${part.nama} tidak mencukupi (tersedia: ${part.stok}, dibutuhkan: ${part.qtyNeeded}).`
        );
      }
    }

    // Potong stok dan catat mutasi PergerakanStok (FR-13)
    for (const [sukuCadangId, part] of requiredParts.entries()) {
      await tx.sukuCadang.update({
        where: { id: sukuCadangId },
        data: { stok: { decrement: part.qtyNeeded } },
      });

      await tx.pergerakanStok.create({
        data: {
          sukuCadangId,
          jenis: JenisPergerakanStok.keluar,
          jumlah: part.qtyNeeded,
          alasan: `Pemotongan otomatis bahan paket jasa untuk pesanan ${order.kode_pesanan}`,
        },
      });
    }

    // Ubah status pesanan menjadi Dikerjakan
    return await tx.pesanan.update({
      where: { id: pesananId },
      data: {
        status: StatusPesanan.Dikerjakan,
        disetujui_pada: new Date(),
      },
    });
  });
}

/**
 * Ambil daftar semua pesanan dengan filter dan pagination
 */
export async function getOrders(params?: {
  search?: string;
  status?: StatusPesanan;
  skip?: number;
  take?: number;
}) {
  const { search, status, skip = 0, take = 20 } = params || {};

  const where: Prisma.PesananWhereInput = {};
  if (status) {
    where.status = status;
  }
  if (search) {
    where.OR = [
      { kode_pesanan: { contains: search, mode: "insensitive" } },
      { pelanggan: { nama: { contains: search, mode: "insensitive" } } },
      { kendaraan: { nomor_polisi: { contains: search, mode: "insensitive" } } },
    ];
  }

  const [total, rawOrders] = await Promise.all([
    prisma.pesanan.count({ where }),
    prisma.pesanan.findMany({
      where,
      skip,
      take,
      orderBy: { created_at: "desc" },
      include: {
        pelanggan: true,
        kendaraan: true,
        itemJasa: {
        include: {
          jasa: {
            include: {
              bahanJasa: {
                orderBy: { id: "asc" },
              },
            },
          },
        },
      },
        tahapan: {
          where: { status: "berjalan" },
          take: 1,
        },
        pembayaran: true,
      },
    }),
  ]);

  const orders = await attachAssignedMechanics(rawOrders);
  return { total, orders };
}

/**
 * Ambil detail pesanan lengkap berdasarkan kode_pesanan unik
 */
export async function getOrderByCode(kodePesanan: string) {
  const order = await prisma.pesanan.findUnique({
    where: { kode_pesanan: kodePesanan },
    include: {
      pelanggan: true,
      kendaraan: true,
      userPembuat: { select: { id: true, nama: true, peran: true } },
      itemJasa: {
        include: {
          jasa: {
            include: {
              bahanJasa: {
                orderBy: { id: "asc" },
              },
            },
          },
        },
      },
      itemSukuCadang: { include: { sukuCadang: true } },
      tahapan: {
        orderBy: { urutan: "asc" },
        include: {
          pembaruan: {
            include: { foto: true },
          },
        },
      },
      pembayaran: {
        orderBy: { tanggal: "desc" },
        include: { userPencatat: { select: { nama: true } } },
      },
    },
  });

  if (!order) return null;
  const [enriched] = await attachAssignedMechanics([order]);
  return enriched;
}

/**
 * Catat pembayaran bertahap (DP / Pelunasan) (FR-27, FR-28)
 */
export async function recordPayment(data: {
  pesananId: number;
  jumlah: number;
  metode: MetodePembayaran;
  dicatatOlehId: number;
}) {
  return await prisma.$transaction(async (tx) => {
    const payment = await tx.pembayaran.create({
      data: {
        pesananId: data.pesananId,
        jumlah: data.jumlah,
        metode: data.metode,
        dicatat_oleh: data.dicatatOlehId,
      },
    });

    // Cek total akumulasi pembayaran
    const order = await tx.pesanan.findUnique({
      where: { id: data.pesananId },
      include: { pembayaran: true },
    });

    if (order) {
      const totalPaid = order.pembayaran.reduce((sum, p) => sum + Number(p.jumlah), 0);
      const totalEstimasi = Number(order.estimasi_total);

      // Jika sudah lunas dan motor sudah di tahap siap diambil, boleh transisi ke Selesai
      if (totalPaid >= totalEstimasi && order.status === StatusPesanan.Siap_Diambil) {
        await tx.pesanan.update({
          where: { id: data.pesananId },
          data: { status: StatusPesanan.Selesai },
        });
      }
    }

    return payment;
  });
}
