"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Printer, Download, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency } from "@/utils/formatCurrency";
import { formatDate } from "@/utils/formatDate";

interface NotaWrapperProps {
  order: any;
}

export function NotaWrapper({ order }: NotaWrapperProps) {
  const nomorNota = `NT-${order.id.toString().padStart(4, "0")}`;
  const tanggal = formatDate(order.created_at);

  const jasaList = order.itemJasa.map((j: any) => ({
    nama: j.jasa?.nama ?? j.nama_kustom ?? "Layanan Jasa Kustom",
    isCustom: !j.jasaId,
    harga: j.harga,
  }));

  const partsList = order.itemSukuCadang.map((p: any) => ({
    nama: p.sukuCadang?.nama || "Suku Cadang",
    jml: p.jumlah,
    harga: p.harga,
  }));

  const pembayaranList = order.pembayaran.map((p: any) => ({
    metode: p.metode.toUpperCase(),
    tanggal: formatDate(p.tanggal),
    jumlah: Number(p.jumlah),
  }));

  const totalJasa = jasaList.reduce((s: number, j: any) => s + j.harga, 0);
  const totalSukuCadang = partsList.reduce(
    (s: number, p: any) => s + p.harga * p.jml,
    0
  );
  const grandTotal =
    Number(order.estimasi_total) || totalJasa + totalSukuCadang;
  const totalDibayar = pembayaranList.reduce(
    (s: number, p: any) => s + p.jumlah,
    0
  );
  const sisaTagihan = Math.max(0, grandTotal - totalDibayar);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-dvh bg-background p-4 sm:p-8 print:bg-white print:p-0">
      {/* Top Action Bar (hidden when printing) */}
      <div className="max-w-3xl mx-auto mb-6 flex items-center justify-between print:hidden">
        <Button asChild variant="outline" size="sm">
          <Link href={`/pesanan/${order.kode_pesanan}`}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Kembali ke pesanan</span>
          </Link>
        </Button>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Download className="size-4" aria-hidden="true" />
            <span>Simpan PDF</span>
          </Button>
          <Button size="sm" onClick={handlePrint}>
            <Printer className="size-4" aria-hidden="true" />
            <span>Cetak Nota</span>
          </Button>
        </div>
      </div>

      {/* Printable Sheet (Selalu kertas putih agar siap cetak) */}
      <div className="max-w-3xl mx-auto bg-white text-slate-900 border border-slate-200 rounded-xl p-8 sm:p-12 shadow-sm print:shadow-none print:border-none print:p-0 print:m-0">
        {/* Header Nota */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between pb-6 border-b border-slate-200 gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-lg bg-orange-600 text-white flex items-center justify-center">
                <Wrench className="size-4" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-black tracking-tight text-slate-900">
                GarageLog Workshop
              </h1>
            </div>
            <p className="text-xs text-slate-500">
              Jalan Raya Otomotif No. 123, Jakarta Selatan &bull; Telp: 0812-3456-7890
            </p>
            <p className="text-xs text-slate-500 font-mono">
              Spesialis Modifikasi &amp; Kustom Motor
            </p>
          </div>

          <div className="sm:text-right space-y-1">
            <h2 className="text-lg font-bold text-slate-900 tracking-wider">
              NOTA PEMBAYARAN
            </h2>
            <p className="text-xs font-mono font-semibold text-slate-700">
              {nomorNota}
            </p>
            <p className="text-xs text-slate-500">Tanggal: {tanggal}</p>
          </div>
        </div>

        {/* Info Pelanggan & Kendaraan */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-slate-200 text-xs">
          <div>
            <span className="font-bold text-slate-500 uppercase tracking-wider block mb-1">
              Data Pelanggan:
            </span>
            <p className="font-bold text-sm text-slate-900">
              {order.pelanggan?.nama}
            </p>
            <p className="text-slate-600">Telepon: {order.pelanggan?.telepon}</p>
            <div className="mt-2 inline-block px-2.5 py-1 bg-slate-100 rounded text-slate-700 font-mono font-bold">
              Kode Lacak: {order.kode_pesanan}
            </div>
          </div>

          <div>
            <span className="font-bold text-slate-500 uppercase tracking-wider block mb-1">
              Kendaraan:
            </span>
            <p className="font-bold text-sm text-slate-900">
              {order.kendaraan?.merek} {order.kendaraan?.model}
            </p>
            <p className="text-slate-600">
              Tahun: {order.kendaraan?.tahun} &bull; Plat:{" "}
              {order.kendaraan?.nomor_polisi}
            </p>
            <p className="text-slate-600">
              Perkiraan Selesai: {formatDate(order.perkiraan_selesai)}
            </p>
          </div>
        </div>

        {/* Tabel Rincian Jasa & Suku Cadang */}
        <div className="py-6 border-b border-slate-200">
          <Table className="text-xs">
            <TableHeader>
              <TableRow className="border-slate-300 hover:bg-transparent">
                <TableHead className="py-2 px-0 text-slate-700 font-bold">
                  Deskripsi Layanan / Komponen
                </TableHead>
                <TableHead className="py-2 px-0 text-center w-16 text-slate-700 font-bold">
                  Jml
                </TableHead>
                <TableHead className="py-2 px-0 text-right w-28 text-slate-700 font-bold">
                  Harga
                </TableHead>
                <TableHead className="py-2 px-0 text-right w-28 text-slate-700 font-bold">
                  Subtotal
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jasaList.map((j: any, i: number) => (
                <TableRow
                  key={`j-${i}`}
                  className="border-slate-100 hover:bg-transparent"
                >
                  <TableCell className="py-2.5 px-0 font-medium text-slate-900">
                    {j.nama} ({j.isCustom ? "Jasa Kustom" : "Jasa"})
                  </TableCell>
                  <TableCell className="py-2.5 px-0 text-center font-mono tabular-nums text-slate-700">
                    1
                  </TableCell>
                  <TableCell className="py-2.5 px-0 text-right tabular-nums text-slate-700">
                    {formatCurrency(j.harga)}
                  </TableCell>
                  <TableCell className="py-2.5 px-0 text-right font-semibold tabular-nums text-slate-900">
                    {formatCurrency(j.harga)}
                  </TableCell>
                </TableRow>
              ))}
              {partsList.map((p: any, i: number) => (
                <TableRow
                  key={`p-${i}`}
                  className="border-slate-100 hover:bg-transparent"
                >
                  <TableCell className="py-2.5 px-0 font-medium text-slate-900">
                    {p.nama} (Suku Cadang)
                  </TableCell>
                  <TableCell className="py-2.5 px-0 text-center font-mono tabular-nums text-slate-700">
                    {p.jml}
                  </TableCell>
                  <TableCell className="py-2.5 px-0 text-right tabular-nums text-slate-700">
                    {formatCurrency(p.harga)}
                  </TableCell>
                  <TableCell className="py-2.5 px-0 text-right font-semibold tabular-nums text-slate-900">
                    {formatCurrency(p.harga * p.jml)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Total Ringkasan & Riwayat Pembayaran */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-slate-200 text-xs">
          <div>
            <span className="font-bold text-slate-700 uppercase tracking-wider block mb-2">
              Riwayat Pembayaran:
            </span>
            {pembayaranList.length === 0 ? (
              <p className="text-slate-400">Belum ada pembayaran yang dicatat.</p>
            ) : (
              <div className="space-y-1.5 font-mono">
                {pembayaranList.map((pay: any, idx: number) => (
                  <div
                    key={idx}
                    className="flex justify-between py-1 border-b border-slate-100"
                  >
                    <span>
                      {pay.tanggal} ({pay.metode})
                    </span>
                    <span className="font-bold tabular-nums text-emerald-700">
                      {formatCurrency(pay.jumlah)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal Jasa:</span>
              <span className="tabular-nums">{formatCurrency(totalJasa)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Subtotal Suku Cadang:</span>
              <span className="tabular-nums">
                {formatCurrency(totalSukuCadang)}
              </span>
            </div>
            <Separator className="bg-slate-200" />
            <div className="flex justify-between font-bold text-slate-900">
              <span>Total Estimasi:</span>
              <span className="tabular-nums">{formatCurrency(grandTotal)}</span>
            </div>
            <div className="flex justify-between font-bold text-emerald-600">
              <span>Total Diterima:</span>
              <span className="tabular-nums">
                {formatCurrency(totalDibayar)}
              </span>
            </div>
            <Separator className="bg-slate-200" />
            <div className="flex justify-between font-black text-sm text-orange-600">
              <span>Sisa Tagihan:</span>
              <span className="tabular-nums">{formatCurrency(sisaTagihan)}</span>
            </div>
          </div>
        </div>

        {/* Footer & Ketentuan */}
        <div className="pt-6 flex flex-col sm:flex-row justify-between items-end gap-6 text-xs text-slate-500">
          <div className="space-y-1 max-w-sm">
            <p className="font-bold text-slate-700">
              Petunjuk Pelacakan Online:
            </p>
            <p>
              Pantau tahapan pengerjaan motor dan foto dokumentasi secara
              transparan di <strong>/lacak</strong> dengan kode:{" "}
              <strong className="text-slate-900 font-mono">
                {order.kode_pesanan}
              </strong>
              .
            </p>
          </div>

          <div className="text-center sm:text-right space-y-8">
            <p>Hormat kami,</p>
            <p className="font-bold text-slate-900 border-t border-slate-400 pt-1 w-36">
              GarageLog Workshop
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
