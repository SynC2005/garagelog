"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Calculator, Percent, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { calculateServicePriceBreakdown } from "@/lib/servicePricing";
import { updateWorkshopMarginAction } from "@/server/api/pengaturan/pengaturanApi";
import { formatCurrency } from "@/utils/formatCurrency";

interface MarginSettingsTabProps {
  initialMarginPersen: number;
  canManage: boolean;
  onNotify: (type: "success" | "error", message: string) => void;
}

const MARGIN_PRESETS = [10, 15, 20, 25, 30] as const;

export function MarginSettingsTab({
  initialMarginPersen,
  canManage,
  onNotify,
}: MarginSettingsTabProps) {
  const router = useRouter();
  const [marginInput, setMarginInput] = React.useState(
    String(initialMarginPersen)
  );
  const [prevInitial, setPrevInitial] = React.useState(initialMarginPersen);
  const [isSaving, setIsSaving] = React.useState(false);

  if (prevInitial !== initialMarginPersen) {
    setPrevInitial(initialMarginPersen);
    setMarginInput(String(initialMarginPersen));
  }

  const parsedMargin = Number(marginInput);
  const safeMargin =
    Number.isFinite(parsedMargin) && parsedMargin >= 0 ? parsedMargin : 0;

  const sampleBreakdown = calculateServicePriceBreakdown({
    materials: [{ jumlah: 1, hargaSatuan: 200000 }],
    biayaJasa: 300000,
    marginPersen: safeMargin,
  });

  const handleSaveMargin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || isSaving) return;

    if (!Number.isFinite(parsedMargin) || parsedMargin < 0 || parsedMargin > 500) {
      onNotify("error", "Persentase margin harus berada di antara 0% dan 500%.");
      return;
    }

    setIsSaving(true);
    const res = await updateWorkshopMarginAction(parsedMargin);
    setIsSaving(false);

    if (res.success && res.data) {
      setMarginInput(String(res.data.marginPersen));
      onNotify(
        "success",
        `Margin keuntungan diubah ke ${res.data.marginPersen}%. ${res.data.updatedServicesCount} katalog jasa telah diperbarui otomatis.`
      );
      router.refresh();
    } else {
      onNotify(
        "error",
        res.error || "Gagal menyimpan pengaturan margin keuntungan."
      );
    }
  };

  return (
    <Card className="py-0 gap-0 overflow-hidden">
      <CardHeader className="p-4 sm:p-5 border-b border-border">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <Percent className="size-4 text-primary" aria-hidden="true" />
          <span>Pengaturan Margin Keuntungan Jasa</span>
        </CardTitle>
        <p className="text-xs text-muted-foreground mt-0.5">
          Persentase margin ditambahkan secara otomatis ke total biaya barang
          yang dipakai + biaya jasa untuk menentukan harga jual di Katalog Jasa.
        </p>
      </CardHeader>

      <CardContent className="p-4 sm:p-5">
        <form
          onSubmit={handleSaveMargin}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          {/* Input Margin */}
          <div className="lg:col-span-6 space-y-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="workshop-margin-pct"
                className="text-xs font-semibold"
              >
                Persentase Margin Keuntungan (%) *
              </Label>
              <div className="relative max-w-xs">
                <Input
                  id="workshop-margin-pct"
                  type="number"
                  required
                  min={0}
                  max={500}
                  step="0.5"
                  disabled={!canManage}
                  value={marginInput}
                  onChange={(e) => setMarginInput(e.target.value)}
                  className="h-10 pr-9 text-sm font-mono font-bold tabular-nums"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground pointer-events-none">
                  %
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Nilai bawaan: 20%. Menyimpan angka baru akan langsung menghitung
                ulang seluruh tarif jual di menu Katalog Jasa.
              </p>
            </div>

            {canManage && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Pilihan Cepat
                </p>
                <div className="flex flex-wrap gap-2">
                  {MARGIN_PRESETS.map((pct) => {
                    const active = safeMargin === pct;
                    return (
                      <Button
                        key={pct}
                        type="button"
                        size="xs"
                        variant={active ? "secondary" : "outline"}
                        onClick={() => setMarginInput(String(pct))}
                        className={`font-mono tabular-nums ${
                          active ? "border-primary text-primary font-bold" : ""
                        }`}
                      >
                        {pct}%
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}

            {canManage && (
              <div className="pt-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSaving}
                  className="text-xs font-semibold"
                >
                  <Save className="size-3.5" aria-hidden="true" />
                  <span>
                    {isSaving
                      ? "Menghitung Ulang..."
                      : "Simpan & Terapkan ke Katalog Jasa"}
                  </span>
                </Button>
              </div>
            )}
          </div>

          {/* Simulasi Perhitungan Otomatis */}
          <div className="lg:col-span-6 rounded-lg border border-border bg-muted/40 p-4 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <Calculator className="size-4 text-primary" aria-hidden="true" />
              <span>Simulasi Rumus Harga Jasa ({safeMargin}%)</span>
            </div>

            <div className="space-y-1.5 text-muted-foreground">
              <div className="flex items-center justify-between gap-2">
                <span>Contoh total barang yang dipakai</span>
                <span className="font-mono tabular-nums text-foreground">
                  {formatCurrency(sampleBreakdown.totalBahan)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>+ Biaya jasa (diisi admin)</span>
                <span className="font-mono tabular-nums text-foreground">
                  {formatCurrency(sampleBreakdown.biayaJasa)}
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-2 font-medium text-foreground">
                <span>Subtotal Modal</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(sampleBreakdown.subtotalModal)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-primary font-medium">
                <span>+ Margin Keuntungan ({safeMargin}%)</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(sampleBreakdown.nominalMargin)}
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-2 text-sm font-extrabold text-foreground pt-0.5">
                <span>Harga Akhir Katalog Jasa</span>
                <span className="font-mono tabular-nums text-primary">
                  {formatCurrency(sampleBreakdown.hargaAkhir)}
                </span>
              </div>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

