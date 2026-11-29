"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Package,
  Wrench,
  Percent,
  CheckCircle2,
  AlertCircle,
  Settings2,
} from "lucide-react";
import { toast } from "sonner";
import { StaffLayout } from "@/components/layout/StaffLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createServiceAction,
  updateServiceAction,
} from "@/server/api/jasa/jasaApi";
import {
  calculateServicePriceBreakdown,
  type ServiceCatalogItem,
  type ServiceMaterialItem,
} from "@/lib/servicePricing";
import { formatCurrency } from "@/utils/formatCurrency";
import type { FeatureCode } from "@/lib/rbac";
import type { PeranUser } from "@prisma/client";

export interface InventoryPartOption {
  id: number;
  nama: string;
  SKU: string;
  harga_jual: number;
  stok: number;
}

interface JasaWrapperProps {
  initialServices: ServiceCatalogItem[];
  inventoryCatalog: InventoryPartOption[];
  marginPersen: number;
  activeStaff?: {
    nama: string;
    peran: PeranUser;
  };
  allowedFeatures?: Partial<Record<FeatureCode, boolean>>;
  canManage?: boolean;
}

export function JasaWrapper({
  initialServices,
  inventoryCatalog,
  marginPersen,
  activeStaff,
  allowedFeatures,
  canManage = true,
}: JasaWrapperProps) {
  const router = useRouter();
  const [services, setServices] =
    React.useState<ServiceCatalogItem[]>(initialServices);
  const [prevInitialServices, setPrevInitialServices] =
    React.useState<ServiceCatalogItem[]>(initialServices);

  if (initialServices !== prevInitialServices) {
    setPrevInitialServices(initialServices);
    setServices(initialServices);
  }

  const [searchQuery, setSearchQuery] = React.useState("");
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingServiceId, setEditingServiceId] = React.useState<number | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Form states for Jasa Create/Edit Modal
  const [nama, setNama] = React.useState("");
  const [deskripsi, setDeskripsi] = React.useState("");
  const [biayaJasaStr, setBiayaJasaStr] = React.useState("0");
  const [materials, setMaterials] = React.useState<ServiceMaterialItem[]>([]);

  // Stock part selector states
  const [selectedPartId, setSelectedPartId] = React.useState<string>("");
  const [selectedPartQtyStr, setSelectedPartQtyStr] = React.useState("1");

  // Manual (non-stock) material inline builder states
  const [showManualMaterialForm, setShowManualMaterialForm] =
    React.useState(false);
  const [manualName, setManualName] = React.useState("");
  const [manualQtyStr, setManualQtyStr] = React.useState("1");
  const [manualPriceStr, setManualPriceStr] = React.useState("");

  const filteredServices = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return services;
    return services.filter((s) => {
      const inName = s.nama.toLowerCase().includes(q);
      const inDesc = (s.deskripsi ?? "").toLowerCase().includes(q);
      const inMaterials = s.bahanJasa.some((b) =>
        b.nama.toLowerCase().includes(q)
      );
      return inName || inDesc || inMaterials;
    });
  }, [services, searchQuery]);

  const parsedBiayaJasa = React.useMemo(() => {
    const val = Number(biayaJasaStr);
    return Number.isFinite(val) && val >= 0 ? val : 0;
  }, [biayaJasaStr]);

  const priceBreakdown = React.useMemo(
    () =>
      calculateServicePriceBreakdown({
        materials: materials.map((m) => ({
          jumlah: m.jumlah,
          hargaSatuan: m.hargaSatuan,
        })),
        biayaJasa: parsedBiayaJasa,
        marginPersen,
      }),
    [materials, parsedBiayaJasa, marginPersen]
  );

  const resetForm = () => {
    setEditingServiceId(null);
    setNama("");
    setDeskripsi("");
    setBiayaJasaStr("0");
    setMaterials([]);
    setSelectedPartId("");
    setSelectedPartQtyStr("1");
    setShowManualMaterialForm(false);
    setManualName("");
    setManualQtyStr("1");
    setManualPriceStr("");
  };

  const openCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (service: ServiceCatalogItem) => {
    resetForm();
    setEditingServiceId(service.id);
    setNama(service.nama);
    setDeskripsi(service.deskripsi ?? "");
    setBiayaJasaStr(String(Math.round(Number(service.biaya_jasa) || 0)));
    setMaterials(
      service.bahanJasa.map((b) => ({
        id: b.id,
        sukuCadangId: b.sukuCadangId,
        nama: b.nama,
        jumlah: b.jumlah,
        hargaSatuan: Number(b.harga_satuan),
      }))
    );
    setIsModalOpen(true);
  };

  const handleAddStockMaterial = () => {
    const partId = Number(selectedPartId);
    const qty = Math.max(1, Math.round(Number(selectedPartQtyStr) || 1));
    if (!partId) {
      toast.error("Pilih barang dari stok terlebih dahulu.");
      return;
    }

    const part = inventoryCatalog.find((p) => p.id === partId);
    if (!part) return;

    setMaterials((prev) => {
      const existingIdx = prev.findIndex((m) => m.sukuCadangId === part.id);
      if (existingIdx >= 0) {
        return prev.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                jumlah: item.jumlah + qty,
                hargaSatuan: part.harga_jual,
              }
            : item
        );
      }
      return [
        ...prev,
        {
          sukuCadangId: part.id,
          nama: part.nama,
          jumlah: qty,
          hargaSatuan: part.harga_jual,
        },
      ];
    });

    setSelectedPartId("");
    setSelectedPartQtyStr("1");
  };

  const handleAddManualMaterial = () => {
    const cleanName = manualName.trim();
    const qty = Math.max(1, Math.round(Number(manualQtyStr) || 1));
    const unitPrice = Number(manualPriceStr);

    if (!cleanName) {
      toast.error("Nama bahan tambahan wajib diisi.");
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      toast.error("Harga satuan bahan tidak boleh negatif.");
      return;
    }

    setMaterials((prev) => [
      ...prev,
      {
        sukuCadangId: null,
        nama: cleanName,
        jumlah: qty,
        hargaSatuan: Math.round(unitPrice),
      },
    ]);

    setManualName("");
    setManualQtyStr("1");
    setManualPriceStr("");
    setShowManualMaterialForm(false);
  };

  const handleMaterialQtyChange = (index: number, rawQty: string) => {
    const nextQty = Math.max(1, Math.round(Number(rawQty) || 1));
    setMaterials((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, jumlah: nextQty } : item
      )
    );
  };

  const handleRemoveMaterial = (index: number) => {
    setMaterials((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) {
      toast.error("Nama jasa wajib diisi.");
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      const payload = {
        nama: nama.trim(),
        deskripsi: deskripsi.trim() || undefined,
        biayaJasa: parsedBiayaJasa,
        materials: materials.map((m) => ({
          sukuCadangId: m.sukuCadangId ?? null,
          nama: m.nama.trim(),
          jumlah: Math.max(1, Math.round(m.jumlah)),
          hargaSatuan: Math.max(0, Number(m.hargaSatuan) || 0),
        })),
      };

      const res =
        editingServiceId !== null
          ? await updateServiceAction(editingServiceId, payload)
          : await createServiceAction(payload);

      if (res.success && res.data) {
        const savedService = res.data;
        if (editingServiceId !== null) {
          setServices((prev) =>
            prev.map((s) => (s.id === savedService.id ? savedService : s))
          );
          const msg = `Jasa "${savedService.nama}" berhasil diperbarui.`;
          setFeedback({ type: "success", message: msg });
          toast.success(msg);
        } else {
          setServices((prev) =>
            [...prev, savedService].sort((a, b) => a.nama.localeCompare(b.nama))
          );
          const msg = `Jasa "${savedService.nama}" berhasil ditambahkan ke katalog.`;
          setFeedback({ type: "success", message: msg });
          toast.success(msg);
        }
        setIsModalOpen(false);
        resetForm();
        router.refresh();
      } else {
        const errMsg = res.error ?? "Gagal menyimpan data jasa.";
        setFeedback({ type: "error", message: errMsg });
        toast.error(errMsg);
      }
    } catch {
      const errMsg = "Terjadi kesalahan saat menyimpan data jasa.";
      setFeedback({ type: "error", message: errMsg });
      toast.error(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <StaffLayout activeStaff={activeStaff} allowedFeatures={allowedFeatures}>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Katalog Jasa Modifikasi
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Hitung harga jual jasa otomatis dari komposisi bahan, biaya jasa
              tenaga bengkel, dan margin keuntungan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="h-8 px-3 text-xs font-semibold gap-1.5 bg-card"
            >
              <Percent className="size-3.5 text-primary" aria-hidden="true" />
              <span>Margin Aktif: {marginPersen}%</span>
            </Badge>

            {canManage && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1.5"
              >
                <Link href="/pengaturan">
                  <Settings2 className="size-3.5" aria-hidden="true" />
                  <span>Atur Margin</span>
                </Link>
              </Button>
            )}

            {canManage && (
              <Button size="sm" onClick={openCreateModal} className="h-8 text-xs">
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Tambah Jasa</span>
              </Button>
            )}
          </div>
        </div>

        {/* Inline Feedback */}
        {feedback && (
          <Alert
            variant={feedback.type === "error" ? "destructive" : "default"}
            className={
              feedback.type === "success"
                ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
                : undefined
            }
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="size-4" />
            )}
            <AlertDescription className="text-xs font-medium text-current">
              {feedback.message}
            </AlertDescription>
          </Alert>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-sm">
            <Search
              className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <Input
              type="search"
              placeholder="Cari nama jasa, deskripsi, atau bahan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-xs"
              aria-label="Cari katalog jasa"
            />
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            Menampilkan {filteredServices.length} dari {services.length} layanan
          </p>
        </div>

        {/* Catalog Table */}
        <Card className="py-0 gap-0 overflow-hidden">
          <CardContent className="p-0">
            <Table className="text-xs">
              <TableHeader className="bg-muted/60">
                <TableRow>
                  <TableHead className="px-4 py-3">Nama Jasa</TableHead>
                  <TableHead className="px-4 py-3">Bahan Digunakan</TableHead>
                  <TableHead className="px-4 py-3 text-right whitespace-nowrap">
                    Biaya Jasa
                  </TableHead>
                  <TableHead className="px-4 py-3 text-right whitespace-nowrap">
                    Margin ({marginPersen}%)
                  </TableHead>
                  <TableHead className="px-4 py-3 text-right whitespace-nowrap">
                    Harga Akhir
                  </TableHead>
                  {canManage && (
                    <TableHead className="px-4 py-3 text-center whitespace-nowrap">
                      Aksi
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredServices.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={canManage ? 6 : 5}
                      className="px-4 py-10 text-center text-muted-foreground"
                    >
                      Belum ada paket jasa yang sesuai dengan pencarian.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredServices.map((service) => {
                    const rowBreakdown = calculateServicePriceBreakdown({
                      materials: service.bahanJasa.map((b) => ({
                        jumlah: b.jumlah,
                        hargaSatuan: Number(b.harga_satuan),
                      })),
                      biayaJasa: Number(service.biaya_jasa),
                      marginPersen,
                    });
                    const nominalMarginDisplay = Math.max(
                      0,
                      Number(service.harga_dasar) - rowBreakdown.subtotalModal
                    );

                    return (
                      <TableRow key={service.id}>
                        <TableCell className="px-4 py-3 align-top max-w-[260px]">
                          <p className="font-semibold text-foreground">
                            {service.nama}
                          </p>
                          {service.deskripsi && (
                            <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                              {service.deskripsi}
                            </p>
                          )}
                        </TableCell>

                        <TableCell className="px-4 py-3 align-top max-w-[280px]">
                          {service.bahanJasa.length === 0 ? (
                            <span className="text-[11px] text-muted-foreground">
                              Tanpa bahan (jasa tenaga)
                            </span>
                          ) : (
                            <div className="space-y-1">
                              <div className="flex flex-wrap gap-1">
                                {service.bahanJasa.slice(0, 3).map((b) => (
                                  <Badge
                                    key={b.id}
                                    variant="secondary"
                                    className="text-[10px] font-medium px-1.5 py-0"
                                  >
                                    {b.jumlah}x {b.nama}
                                  </Badge>
                                ))}
                                {service.bahanJasa.length > 3 && (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] px-1.5 py-0"
                                  >
                                    +{service.bahanJasa.length - 3} lainnya
                                  </Badge>
                                )}
                              </div>
                              <p className="text-[11px] text-muted-foreground tabular-nums">
                                Total bahan:{" "}
                                {formatCurrency(rowBreakdown.totalBahan)}
                              </p>
                            </div>
                          )}
                        </TableCell>

                        <TableCell className="px-4 py-3 align-top text-right tabular-nums whitespace-nowrap text-foreground">
                          {formatCurrency(Number(service.biaya_jasa))}
                        </TableCell>

                        <TableCell className="px-4 py-3 align-top text-right tabular-nums whitespace-nowrap text-muted-foreground">
                          +{formatCurrency(nominalMarginDisplay)}
                        </TableCell>

                        <TableCell className="px-4 py-3 align-top text-right tabular-nums whitespace-nowrap font-bold text-foreground">
                          {formatCurrency(Number(service.harga_dasar))}
                        </TableCell>

                        {canManage && (
                          <TableCell className="px-4 py-3 align-top text-center">
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              onClick={() => openEditModal(service)}
                              aria-label={`Ubah jasa ${service.nama}`}
                            >
                              <Pencil className="size-3" aria-hidden="true" />
                              <span>Ubah</span>
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Create / Edit Jasa Dialog */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => {
          setIsModalOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto overscroll-contain">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Wrench className="size-4 text-primary" aria-hidden="true" />
              <span>
                {editingServiceId !== null
                  ? "Ubah Paket Jasa & Bahan"
                  : "Tambah Paket Jasa Baru"}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Harga jual akhir dihitung otomatis: (Total Barang/Bahan + Biaya
              Jasa) + Margin {marginPersen}%.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveService} className="space-y-4 text-xs">
            {/* Nama & Deskripsi */}
            <div className="grid grid-cols-1 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="jasa-nama" className="text-xs font-semibold">
                  Nama Jasa Modifikasi
                </Label>
                <Input
                  id="jasa-nama"
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Custom Tangki & Subframe Scrambler"
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="jasa-deskripsi"
                  className="text-xs font-semibold"
                >
                  Deskripsi Singkat (Opsional)
                </Label>
                <Textarea
                  id="jasa-deskripsi"
                  rows={2}
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Jelaskan cakupan pengerjaan untuk referensi kasir dan montir..."
                  className="text-xs resize-none"
                />
              </div>
            </div>

            <Separator />

            {/* Builder Bahan / Barang yang Digunakan */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs font-semibold flex items-center gap-1.5">
                  <Package
                    className="size-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span>Bahan / Barang yang Digunakan</span>
                </Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setShowManualMaterialForm((prev) => !prev)}
                  className="text-xs h-7 text-primary hover:text-primary"
                >
                  <Plus className="size-3" aria-hidden="true" />
                  <span>
                    {showManualMaterialForm
                      ? "Tutup Input Manual"
                      : "Tambah Bahan Non-Stok"}
                  </span>
                </Button>
              </div>

              {/* Pilih dari Suku Cadang (Stok Bengkel) */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="flex-1">
                  <Select
                    value={selectedPartId}
                    onValueChange={setSelectedPartId}
                  >
                    <SelectTrigger
                      className="h-9 text-xs w-full"
                      aria-label="Pilih barang dari stok bengkel"
                    >
                      <SelectValue placeholder="Pilih barang dari stok gudang..." />
                    </SelectTrigger>
                    <SelectContent>
                      {inventoryCatalog.map((part) => (
                        <SelectItem key={part.id} value={String(part.id)}>
                          {part.nama} ({part.SKU}) —{" "}
                          {formatCurrency(part.harga_jual)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={999}
                    value={selectedPartQtyStr}
                    onChange={(e) => setSelectedPartQtyStr(e.target.value)}
                    className="w-20 h-9 text-xs tabular-nums"
                    aria-label="Jumlah barang stok"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleAddStockMaterial}
                    className="h-9 text-xs shrink-0"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    <span>Tambah Barang</span>
                  </Button>
                </div>
              </div>

              {/* Optional Input Bahan Non-Stok Manual */}
              {showManualMaterialForm && (
                <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2.5">
                  <p className="text-[11px] font-semibold text-foreground">
                    Input Bahan Habis Pakai / Non-Stok Manual
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-5">
                      <Input
                        type="text"
                        value={manualName}
                        onChange={(e) => setManualName(e.target.value)}
                        placeholder="Nama bahan (mis. Kawat Las / Thinner)"
                        className="h-8 text-xs bg-background"
                        aria-label="Nama bahan non-stok"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Input
                        type="number"
                        min={1}
                        max={999}
                        value={manualQtyStr}
                        onChange={(e) => setManualQtyStr(e.target.value)}
                        placeholder="Qty"
                        className="h-8 text-xs tabular-nums bg-background"
                        aria-label="Jumlah bahan non-stok"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        type="number"
                        min={0}
                        step={500}
                        value={manualPriceStr}
                        onChange={(e) => setManualPriceStr(e.target.value)}
                        placeholder="Harga satuan (Rp)"
                        className="h-8 text-xs tabular-nums bg-background"
                        aria-label="Harga satuan bahan non-stok"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleAddManualMaterial}
                        className="w-full h-8 text-xs"
                      >
                        Tambah
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Daftar Bahan Terpilih */}
              {materials.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-3 text-center text-[11px] text-muted-foreground">
                  Belum ada bahan ditambahkan. Jika layanan ini murni jasa tanpa
                  pemakaian barang, biarkan kosong.
                </div>
              ) : (
                <div className="rounded-lg border border-border divide-y divide-border overflow-hidden">
                  {materials.map((item, idx) => (
                    <div
                      key={`${item.sukuCadangId ?? "manual"}-${item.nama}-${idx}`}
                      className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2 bg-card"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-foreground truncate">
                            {item.nama}
                          </span>
                          <Badge
                            variant={item.sukuCadangId ? "secondary" : "outline"}
                            className="text-[10px] px-1.5 py-0 shrink-0"
                          >
                            {item.sukuCadangId ? "Stok" : "Manual"}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          {formatCurrency(item.hargaSatuan)} / pcs
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Input
                          type="number"
                          min={1}
                          max={9999}
                          value={item.jumlah}
                          onChange={(e) =>
                            handleMaterialQtyChange(idx, e.target.value)
                          }
                          className="w-16 h-7 text-xs text-center tabular-nums"
                          aria-label={`Jumlah ${item.nama}`}
                        />
                        <span className="w-24 text-right font-semibold tabular-nums text-foreground">
                          {formatCurrency(item.hargaSatuan * item.jumlah)}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => handleRemoveMaterial(idx)}
                          className="text-destructive hover:text-destructive"
                          aria-label={`Hapus ${item.nama}`}
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Separator />

            {/* Biaya Jasa Bebas + Ringkasan Kalkulasi Margin */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="space-y-1.5">
                <Label
                  htmlFor="jasa-biaya"
                  className="text-xs font-semibold"
                >
                  Harga Jasa / Tenaga (Rp)
                </Label>
                <Input
                  id="jasa-biaya"
                  type="number"
                  min={0}
                  step={1000}
                  required
                  value={biayaJasaStr}
                  onChange={(e) => setBiayaJasaStr(e.target.value)}
                  placeholder="Contoh: 250000"
                  className="h-9 text-xs font-semibold tabular-nums"
                />
                <p className="text-[11px] text-muted-foreground">
                  Nominal jasa pengerjaan dapat diisi bebas berapa pun oleh
                  admin.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-muted/50 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Total Bahan / Barang</span>
                  <span className="tabular-nums font-medium text-foreground">
                    {formatCurrency(priceBreakdown.totalBahan)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Harga Jasa (Tenaga)</span>
                  <span className="tabular-nums font-medium text-foreground">
                    {formatCurrency(priceBreakdown.biayaJasa)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Margin Keuntungan ({marginPersen}%)</span>
                  <span className="tabular-nums font-medium text-foreground">
                    +{formatCurrency(priceBreakdown.nominalMargin)}
                  </span>
                </div>
                <Separator className="my-1.5" />
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">
                    Harga Jual Akhir
                  </span>
                  <span className="text-base font-bold text-primary tabular-nums">
                    {formatCurrency(priceBreakdown.hargaAkhir)}
                  </span>
                </div>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsModalOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={isSubmitting}>
                {isSubmitting
                  ? "Menyimpan..."
                  : editingServiceId !== null
                    ? "Simpan Perubahan"
                    : "Simpan Jasa Baru"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </StaffLayout>
  );
}
