"use client";

import * as React from "react";
import { toast } from "sonner";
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
import { Separator } from "@/components/ui/separator";
import {
  createCustomerWithVehicleAction,
  createVehicleAction,
  type QuickCreatedCustomer,
  type QuickCreatedVehicle,
} from "@/server/api/pelanggan/pelangganApi";

interface QuickCustomerVehicleDialogsProps {
  customerDialogOpen: boolean;
  onCustomerDialogOpenChange: (open: boolean) => void;
  vehicleDialogOpen: boolean;
  onVehicleDialogOpenChange: (open: boolean) => void;
  selectedCustomer: { id: number; nama: string } | null;
  onCustomerCreated: (customer: QuickCreatedCustomer) => void;
  onVehicleCreated: (customerId: number, vehicle: QuickCreatedVehicle) => void;
}

const DEFAULT_YEAR = new Date().getFullYear();

export function QuickCustomerVehicleDialogs({
  customerDialogOpen,
  onCustomerDialogOpenChange,
  vehicleDialogOpen,
  onVehicleDialogOpenChange,
  selectedCustomer,
  onCustomerCreated,
  onVehicleCreated,
}: QuickCustomerVehicleDialogsProps) {
  const [custNama, setCustNama] = React.useState("");
  const [custTelepon, setCustTelepon] = React.useState("");
  const [custMerek, setCustMerek] = React.useState("");
  const [custModel, setCustModel] = React.useState("");
  const [custTahun, setCustTahun] = React.useState(String(DEFAULT_YEAR));
  const [custNopol, setCustNopol] = React.useState("");
  const [custError, setCustError] = React.useState<string | null>(null);
  const [isSavingCustomer, setIsSavingCustomer] = React.useState(false);

  const [vehMerek, setVehMerek] = React.useState("");
  const [vehModel, setVehModel] = React.useState("");
  const [vehTahun, setVehTahun] = React.useState(String(DEFAULT_YEAR));
  const [vehNopol, setVehNopol] = React.useState("");
  const [vehError, setVehError] = React.useState<string | null>(null);
  const [isSavingVehicle, setIsSavingVehicle] = React.useState(false);

  const maxYear = DEFAULT_YEAR + 1;

  const resetCustomerForm = () => {
    setCustNama("");
    setCustTelepon("");
    setCustMerek("");
    setCustModel("");
    setCustTahun(String(DEFAULT_YEAR));
    setCustNopol("");
    setCustError(null);
  };

  const resetVehicleForm = () => {
    setVehMerek("");
    setVehModel("");
    setVehTahun(String(DEFAULT_YEAR));
    setVehNopol("");
    setVehError(null);
  };

  const handleSaveNewCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingCustomer) return;
    setCustError(null);
    setIsSavingCustomer(true);

    const res = await createCustomerWithVehicleAction({
      nama: custNama,
      telepon: custTelepon,
      merek: custMerek,
      model: custModel,
      tahun: Number(custTahun),
      nomorPolisi: custNopol,
    });

    setIsSavingCustomer(false);

    if (res.success && res.data) {
      toast.success(
        `Pelanggan ${res.data.nama} & motor ${res.data.kendaraan[0]?.merek ?? ""} siap dipilih.`
      );
      onCustomerCreated(res.data);
      resetCustomerForm();
      onCustomerDialogOpenChange(false);
    } else {
      setCustError(res.error || "Gagal menyimpan pelanggan & motor baru.");
    }
  };

  const handleSaveNewVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || isSavingVehicle) return;
    setVehError(null);
    setIsSavingVehicle(true);

    const res = await createVehicleAction({
      pelangganId: selectedCustomer.id,
      merek: vehMerek.trim(),
      model: vehModel.trim(),
      tahun: Number(vehTahun),
      nomorPolisi: vehNopol.trim(),
    });

    setIsSavingVehicle(false);

    if (res.success && res.data) {
      const v = res.data as QuickCreatedVehicle;
      toast.success(
        `Motor ${v.merek} ${v.model} (${v.nomor_polisi}) ditambahkan ke ${selectedCustomer.nama}.`
      );
      onVehicleCreated(selectedCustomer.id, {
        id: v.id,
        merek: v.merek,
        model: v.model,
        tahun: v.tahun,
        nomor_polisi: v.nomor_polisi,
      });
      resetVehicleForm();
      onVehicleDialogOpenChange(false);
    } else {
      setVehError(res.error || "Gagal mendaftarkan kendaraan baru.");
    }
  };

  return (
    <>
      {/* Modal Tambah Pelanggan + Motor Baru Sekaligus */}
      <Dialog
        open={customerDialogOpen}
        onOpenChange={(open) => {
          if (!open) setCustError(null);
          onCustomerDialogOpenChange(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Tambah Pelanggan &amp; Motor Baru
            </DialogTitle>
            <DialogDescription className="text-xs">
              Data pelanggan dan unit motor langsung terpilih untuk transaksi
              pesanan ini.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveNewCustomer} className="space-y-4 text-xs">
            {custError && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {custError}
              </p>
            )}

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label
                  htmlFor="quick-cust-nama"
                  className="text-xs font-semibold"
                >
                  Nama Pelanggan *
                </Label>
                <Input
                  id="quick-cust-nama"
                  required
                  value={custNama}
                  onChange={(e) => setCustNama(e.target.value)}
                  placeholder="Contoh: Andi Wijaya"
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="quick-cust-telp"
                  className="text-xs font-semibold"
                >
                  Nomor Telepon / WhatsApp *
                </Label>
                <Input
                  id="quick-cust-telp"
                  type="tel"
                  required
                  value={custTelepon}
                  onChange={(e) => setCustTelepon(e.target.value)}
                  placeholder="0812-xxxx-xxxx"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <p className="text-[11px] font-semibold text-muted-foreground">
                Data Kendaraan Motor
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="quick-cust-merek"
                    className="text-xs font-semibold"
                  >
                    Merek *
                  </Label>
                  <Input
                    id="quick-cust-merek"
                    required
                    value={custMerek}
                    onChange={(e) => setCustMerek(e.target.value)}
                    placeholder="Contoh: Yamaha"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="quick-cust-model"
                    className="text-xs font-semibold"
                  >
                    Model *
                  </Label>
                  <Input
                    id="quick-cust-model"
                    required
                    value={custModel}
                    onChange={(e) => setCustModel(e.target.value)}
                    placeholder="Contoh: XSR 155"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="quick-cust-tahun"
                    className="text-xs font-semibold"
                  >
                    Tahun Pembuatan *
                  </Label>
                  <Input
                    id="quick-cust-tahun"
                    type="number"
                    required
                    min={1950}
                    max={maxYear}
                    value={custTahun}
                    onChange={(e) => setCustTahun(e.target.value)}
                    className="h-9 text-xs tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="quick-cust-nopol"
                    className="text-xs font-semibold"
                  >
                    Nomor Polisi *
                  </Label>
                  <Input
                    id="quick-cust-nopol"
                    required
                    value={custNopol}
                    onChange={(e) => setCustNopol(e.target.value)}
                    placeholder="B 1234 ABC"
                    className="h-9 text-xs font-mono uppercase"
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onCustomerDialogOpenChange(false)}
                className="text-xs"
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSavingCustomer}
                className="text-xs font-semibold"
              >
                {isSavingCustomer ? "Menyimpan..." : "Simpan & Pilih"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Tambah Motor Baru untuk Pelanggan Terpilih */}
      <Dialog
        open={vehicleDialogOpen}
        onOpenChange={(open) => {
          if (!open) setVehError(null);
          onVehicleDialogOpenChange(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Tambah Motor Baru
            </DialogTitle>
            <DialogDescription className="text-xs">
              {selectedCustomer
                ? `Daftarkan kendaraan baru untuk pelanggan ${selectedCustomer.nama}.`
                : "Pilih pelanggan terlebih dahulu."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveNewVehicle} className="space-y-3 text-xs">
            {vehError && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {vehError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label
                  htmlFor="quick-veh-merek"
                  className="text-xs font-semibold"
                >
                  Merek *
                </Label>
                <Input
                  id="quick-veh-merek"
                  required
                  value={vehMerek}
                  onChange={(e) => setVehMerek(e.target.value)}
                  placeholder="Contoh: Honda"
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="quick-veh-model"
                  className="text-xs font-semibold"
                >
                  Model *
                </Label>
                <Input
                  id="quick-veh-model"
                  required
                  value={vehModel}
                  onChange={(e) => setVehModel(e.target.value)}
                  placeholder="Contoh: Tiger 2000"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label
                  htmlFor="quick-veh-tahun"
                  className="text-xs font-semibold"
                >
                  Tahun Pembuatan *
                </Label>
                <Input
                  id="quick-veh-tahun"
                  type="number"
                  required
                  min={1950}
                  max={maxYear}
                  value={vehTahun}
                  onChange={(e) => setVehTahun(e.target.value)}
                  className="h-9 text-xs tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="quick-veh-nopol"
                  className="text-xs font-semibold"
                >
                  Nomor Polisi *
                </Label>
                <Input
                  id="quick-veh-nopol"
                  required
                  value={vehNopol}
                  onChange={(e) => setVehNopol(e.target.value)}
                  placeholder="D 4567 XYZ"
                  className="h-9 text-xs font-mono uppercase"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onVehicleDialogOpenChange(false)}
                className="text-xs"
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSavingVehicle || !selectedCustomer}
                className="text-xs font-semibold"
              >
                {isSavingVehicle ? "Menyimpan..." : "Simpan & Pilih"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

