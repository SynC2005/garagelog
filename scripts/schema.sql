-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PeranUser" AS ENUM ('Admin', 'Montir', 'Pemilik');

-- CreateEnum
CREATE TYPE "StatusPesanan" AS ENUM ('Menunggu_Persetujuan', 'Dikerjakan', 'Siap_Diambil', 'Selesai', 'Dibatalkan');

-- CreateEnum
CREATE TYPE "StatusTahap" AS ENUM ('belum', 'berjalan', 'selesai');

-- CreateEnum
CREATE TYPE "JenisPembaruan" AS ENUM ('tahap', 'informasional');

-- CreateEnum
CREATE TYPE "JenisPergerakanStok" AS ENUM ('masuk', 'keluar', 'koreksi');

-- CreateEnum
CREATE TYPE "MetodePembayaran" AS ENUM ('tunai', 'transfer', 'QRIS');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "kata_sandi_hash" TEXT NOT NULL,
    "peran" "PeranUser" NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pelanggan" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "telepon" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pelanggan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kendaraan" (
    "id" SERIAL NOT NULL,
    "pelangganId" INTEGER NOT NULL,
    "merek" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "tahun" INTEGER NOT NULL,
    "nomor_polisi" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kendaraan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jasa" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT,
    "harga_dasar" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jasa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_jasa" (
    "id" SERIAL NOT NULL,
    "pesananId" INTEGER NOT NULL,
    "jasaId" INTEGER NOT NULL,
    "harga" DECIMAL(12,2) NOT NULL,
    "catatan" TEXT,
    "waktu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "item_jasa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suku_cadang" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "SKU" TEXT NOT NULL,
    "harga_jual" DECIMAL(12,2) NOT NULL,
    "stok" INTEGER NOT NULL DEFAULT 0,
    "stok_minimum" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suku_cadang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pergerakan_stok" (
    "id" SERIAL NOT NULL,
    "sukuCadangId" INTEGER NOT NULL,
    "jenis" "JenisPergerakanStok" NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "alasan" TEXT NOT NULL,
    "waktu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pergerakan_stok_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_suku_cadang" (
    "id" SERIAL NOT NULL,
    "pesananId" INTEGER NOT NULL,
    "sukuCadangId" INTEGER NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "harga" DECIMAL(12,2) NOT NULL,
    "waktu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "item_suku_cadang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pesanan" (
    "id" SERIAL NOT NULL,
    "kode_pesanan" TEXT NOT NULL,
    "pelangganId" INTEGER NOT NULL,
    "kendaraanId" INTEGER NOT NULL,
    "status" "StatusPesanan" NOT NULL DEFAULT 'Menunggu_Persetujuan',
    "estimasi_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "disetujui_pada" TIMESTAMP(3),
    "perkiraan_selesai" DATE,
    "dibuat_oleh" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pesanan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_tahap" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL,
    "wajib_foto" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "template_tahap_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tahap_pesanan" (
    "id" SERIAL NOT NULL,
    "pesananId" INTEGER NOT NULL,
    "nama" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL,
    "wajib_foto" BOOLEAN NOT NULL DEFAULT false,
    "status" "StatusTahap" NOT NULL DEFAULT 'belum',

    CONSTRAINT "tahap_pesanan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pembaruan_progres" (
    "id" SERIAL NOT NULL,
    "tahapPesananId" INTEGER NOT NULL,
    "jenis" "JenisPembaruan" NOT NULL DEFAULT 'tahap',
    "catatan" TEXT NOT NULL,
    "dibuat_oleh" INTEGER NOT NULL,
    "waktu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pembaruan_progres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "foto_progres" (
    "id" SERIAL NOT NULL,
    "pembaruanId" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "foto_progres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pembayaran" (
    "id" SERIAL NOT NULL,
    "pesananId" INTEGER NOT NULL,
    "jumlah" DECIMAL(12,2) NOT NULL,
    "metode" "MetodePembayaran" NOT NULL,
    "tanggal" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dicatat_oleh" INTEGER NOT NULL,

    CONSTRAINT "pembayaran_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "suku_cadang_SKU_key" ON "suku_cadang"("SKU");

-- CreateIndex
CREATE UNIQUE INDEX "pesanan_kode_pesanan_key" ON "pesanan"("kode_pesanan");

-- AddForeignKey
ALTER TABLE "kendaraan" ADD CONSTRAINT "kendaraan_pelangganId_fkey" FOREIGN KEY ("pelangganId") REFERENCES "pelanggan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_jasa" ADD CONSTRAINT "item_jasa_pesananId_fkey" FOREIGN KEY ("pesananId") REFERENCES "pesanan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_jasa" ADD CONSTRAINT "item_jasa_jasaId_fkey" FOREIGN KEY ("jasaId") REFERENCES "jasa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pergerakan_stok" ADD CONSTRAINT "pergerakan_stok_sukuCadangId_fkey" FOREIGN KEY ("sukuCadangId") REFERENCES "suku_cadang"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_suku_cadang" ADD CONSTRAINT "item_suku_cadang_pesananId_fkey" FOREIGN KEY ("pesananId") REFERENCES "pesanan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_suku_cadang" ADD CONSTRAINT "item_suku_cadang_sukuCadangId_fkey" FOREIGN KEY ("sukuCadangId") REFERENCES "suku_cadang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesanan" ADD CONSTRAINT "pesanan_pelangganId_fkey" FOREIGN KEY ("pelangganId") REFERENCES "pelanggan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesanan" ADD CONSTRAINT "pesanan_kendaraanId_fkey" FOREIGN KEY ("kendaraanId") REFERENCES "kendaraan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesanan" ADD CONSTRAINT "pesanan_dibuat_oleh_fkey" FOREIGN KEY ("dibuat_oleh") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tahap_pesanan" ADD CONSTRAINT "tahap_pesanan_pesananId_fkey" FOREIGN KEY ("pesananId") REFERENCES "pesanan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembaruan_progres" ADD CONSTRAINT "pembaruan_progres_tahapPesananId_fkey" FOREIGN KEY ("tahapPesananId") REFERENCES "tahap_pesanan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembaruan_progres" ADD CONSTRAINT "pembaruan_progres_dibuat_oleh_fkey" FOREIGN KEY ("dibuat_oleh") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "foto_progres" ADD CONSTRAINT "foto_progres_pembaruanId_fkey" FOREIGN KEY ("pembaruanId") REFERENCES "pembaruan_progres"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembayaran" ADD CONSTRAINT "pembayaran_pesananId_fkey" FOREIGN KEY ("pesananId") REFERENCES "pesanan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembayaran" ADD CONSTRAINT "pembayaran_dicatat_oleh_fkey" FOREIGN KEY ("dicatat_oleh") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE IF NOT EXISTS "pengaturan_landing" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "nama_perusahaan" TEXT NOT NULL DEFAULT 'GarageLog',
    "tagline_perusahaan" TEXT NOT NULL DEFAULT 'Bengkel Modifikasi Motor',
    "logo_url" TEXT,
    "hero_bg_url" TEXT,
    "pemilik_nama" TEXT NOT NULL DEFAULT 'Pak Hendro',
    "pemilik_jabatan" TEXT NOT NULL DEFAULT 'Pemilik & Kepala Mekanik',
    "pemilik_foto_url" TEXT NOT NULL DEFAULT '/images/landing/pemilik-bengkel.jpg',
    "pemilik_kutipan" TEXT NOT NULL,
    "tahun_berdiri" INTEGER NOT NULL DEFAULT 2016,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pengaturan_landing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ulasan_pelanggan" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "motor" TEXT NOT NULL,
    "rating" INTEGER NOT NULL DEFAULT 5,
    "komentar" TEXT NOT NULL,
    "ditampilkan" BOOLEAN NOT NULL DEFAULT true,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ulasan_pelanggan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ulasan_pelanggan_ditampilkan_urutan_idx" ON "ulasan_pelanggan"("ditampilkan", "urutan");

-- AlterTable Jasa & CreateTable BahanJasa & KonfigurasiBengkel
ALTER TABLE "jasa" ADD COLUMN IF NOT EXISTS "biaya_jasa" DECIMAL(12,2) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "bahan_jasa" (
    "id" SERIAL NOT NULL,
    "jasaId" INTEGER NOT NULL,
    "sukuCadangId" INTEGER,
    "nama" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL DEFAULT 1,
    "harga_satuan" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bahan_jasa_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "bahan_jasa_jasaId_idx" ON "bahan_jasa"("jasaId");
CREATE INDEX IF NOT EXISTS "bahan_jasa_sukuCadangId_idx" ON "bahan_jasa"("sukuCadangId");

ALTER TABLE "bahan_jasa" ADD CONSTRAINT "bahan_jasa_jasaId_fkey" FOREIGN KEY ("jasaId") REFERENCES "jasa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "bahan_jasa" ADD CONSTRAINT "bahan_jasa_sukuCadangId_fkey" FOREIGN KEY ("sukuCadangId") REFERENCES "suku_cadang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "konfigurasi_bengkel" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "margin_jasa_persen" DECIMAL(5,2) NOT NULL DEFAULT 20,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "konfigurasi_bengkel_pkey" PRIMARY KEY ("id")
);

-- AlterTable ItemJasa: izinkan item jasa kustom per pesanan tanpa harus terdaftar di katalog master
ALTER TABLE "item_jasa" ALTER COLUMN "jasaId" DROP NOT NULL;
ALTER TABLE "item_jasa" ADD COLUMN IF NOT EXISTS "nama_kustom" TEXT;
CREATE INDEX IF NOT EXISTS "item_jasa_jasaId_idx" ON "item_jasa"("jasaId");

-- Supabase Storage Bucket untuk foto dokumentasi hasil pengerjaan (FR-21: maks 5 MB, JPG/PNG/WebP)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'storage'
          AND table_name = 'buckets'
    ) THEN
        INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
        VALUES (
            'progres-pengerjaan',
            'progres-pengerjaan',
            true,
            5242880,
            ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
        )
        ON CONFLICT (id) DO UPDATE SET
            public = EXCLUDED.public,
            file_size_limit = EXCLUDED.file_size_limit,
            allowed_mime_types = EXCLUDED.allowed_mime_types;
    END IF;
END $$;

