"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/utils/formatCurrency";

export interface CustomOrderServiceDraft {
  tempId: string;
  nama: string;
  harga: number;
  catatan?: string;
}

interface QuickCustomServiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddCustomService: (item: CustomOrderServiceDraft) => void;
}

export function QuickCustomServiceDialog({
  open,
  onOpenChange,
  onAddCustomService,
}: QuickCustomServiceDialogProps) {
  const [nama, setNama] = React.useState("");
  const [hargaStr, setHargaStr] = React.useState("");
  const [catatan, setCatatan] = React.useState("");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const parsedHarga = Number(hargaStr);
  const hasValidPreview =
    hargaStr.trim() !== "" && Number.isFinite(parsedHarga) && parsedHarga >= 0;

  const resetForm = () => {
    setNama("");
    setHargaStr("");
    setCatatan("");
    setErrorMessage(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetForm();
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanName = nama.trim();
    const numericPrice = Number(hargaStr);

    if (!cleanName) {
      setErrorMessage("Nama paket jasa kustom wajib diisi.");
      return;
    }
    if (
      hargaStr.trim() === "" ||
      !Number.isFinite(numericPrice) ||
      numericPrice < 0
    ) {
      setErrorMessage("Masukkan estimasi harga jasa minimal Rp 0.");
      return;
    }

    const cleanCatatan = catatan.trim() || undefined;
    const tempId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    onAddCustomService({
      tempId,
      nama: cleanName,
      harga: Math.round(numericPrice),
      catatan: cleanCatatan,
    });

    toast.success(`Jasa kustom "${cleanName}" ditambahkan ke pesanan.`);
    resetForm();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain">
        <DialogHeader>
          <DialogTitle>Tambah Paket Jasa Kustom</DialogTitle>
          <DialogDescription className="text-xs">
            Tambahkan pengerjaan khusus sesuai permintaan langsung pelanggan
            yang belum tersedia di katalog standar.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {errorMessage && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label
              htmlFor="custom-service-name"
              className="text-xs font-semibold"
            >
              Nama Paket Jasa Kustom
            </Label>
            <Input
              id="custom-service-name"
              type="text"
              required
              maxLength={150}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Las Braket Kaliper Belakang CNC"
              className="h-9 text-xs"
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="custom-service-price"
                className="text-xs font-semibold"
              >
                Harga Jasa Kustom (Rp)
              </Label>
              {hasValidPreview && (
                <span className="text-[11px] font-semibold text-primary tabular-nums">
                  {formatCurrency(Math.round(parsedHarga))}
                </span>
              )}
            </div>
            <Input
              id="custom-service-price"
              type="number"
              min={0}
              step={1000}
              required
              value={hargaStr}
              onChange={(e) => setHargaStr(e.target.value)}
              placeholder="Contoh: 350000"
              className="h-9 text-xs tabular-nums font-semibold"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="custom-service-note"
              className="text-xs font-semibold"
            >
              Catatan Request Pelanggan (Opsional)
            </Label>
            <Textarea
              id="custom-service-note"
              rows={2}
              maxLength={300}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Detail spesifikasi atau permintaan khusus untuk montir..."
              className="text-xs resize-none"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" size="sm">
              Tambahkan ke Pesanan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

