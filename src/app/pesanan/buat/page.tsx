import { BuatPesananWrapper } from "./BuatPesananWrapper";
import { getCustomers } from "@/server/services/pelanggan/pelangganService";
import { getServices } from "@/server/services/jasa/jasaService";
import { getStageTemplates } from "@/server/services/pengaturan/pengaturanService";
import { getActiveMechanics } from "@/server/services/pesanan/pesananService";
import { requirePageAccess } from "@/server/services/auth/rbacService";
import { AccessDeniedView } from "@/components/layout/AccessDeniedView";
import { serializeDecimals } from "@/utils/serialize";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Buat Pesanan Baru — GarageLog",
  description:
    "Formulir pembuatan pesanan modifikasi dan estimasi biaya bengkel.",
};

export default async function BuatPesananPage() {
  const access = await requirePageAccess("pesanan");
  if (!access.hasAccess || !access.canManage) {
    return (
      <AccessDeniedView
        staff={{ nama: access.user.nama, peran: access.user.peran }}
        allowedFeatures={access.allowedFeatures}
        featureName="Buat Pesanan Modifikasi"
      />
    );
  }

  const [customers, services, stageTemplates, mechanics] = await Promise.all([
    getCustomers(),
    getServices(),
    getStageTemplates(),
    getActiveMechanics(),
  ]);

  const formattedServices = services.map((s) => {
    const bahanCount = s.bahanJasa.length;
    const bahanPreview = s.bahanJasa
      .slice(0, 2)
      .map((b) => `${b.jumlah}x ${b.nama}`)
      .join(", ");
    const bahanSummary =
      bahanCount > 2
        ? `${bahanPreview}, +${bahanCount - 2} lainnya`
        : bahanPreview;

    return {
      id: s.id,
      nama: s.nama,
      harga_dasar: Number(s.harga_dasar),
      bahanSummary: bahanSummary || undefined,
      stockMaterials: s.bahanJasa
        .filter((b): b is typeof b & { sukuCadangId: number } => b.sukuCadangId !== null)
        .map((b) => ({
          sukuCadangId: b.sukuCadangId,
          nama: b.nama,
          jumlah: b.jumlah,
        })),
    };
  });

  return (
    <BuatPesananWrapper
      customers={serializeDecimals(customers)}
      servicesCatalog={formattedServices}
      stageTemplates={serializeDecimals(stageTemplates)}
      mechanics={mechanics}
      canManageCustomer={access.permissions.pelanggan.dapat_kelola}
      activeStaff={{ nama: access.user.nama, peran: access.user.peran }}
      allowedFeatures={access.allowedFeatures}
    />
  );
}
