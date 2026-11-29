import { getServices } from "@/server/services/jasa/jasaService";
import { getInventory } from "@/server/services/stok/stokService";
import { getWorkshopMargin } from "@/server/services/pengaturan/marginService";
import { JasaWrapper } from "./JasaWrapper";
import { requirePageAccess } from "@/server/services/auth/rbacService";
import { AccessDeniedView } from "@/components/layout/AccessDeniedView";

export const metadata = {
  title: "Katalog Jasa Modifikasi — GarageLog",
  description:
    "Daftar paket dan jenis jasa modifikasi motor yang ditawarkan bengkel.",
};

export const dynamic = "force-dynamic";

export default async function JasaPage() {
  const access = await requirePageAccess("jasa");
  if (!access.hasAccess) {
    return (
      <AccessDeniedView
        staff={{ nama: access.user.nama, peran: access.user.peran }}
        allowedFeatures={access.allowedFeatures}
        featureName="Katalog Jasa"
      />
    );
  }

  const [services, spareParts, marginPersen] = await Promise.all([
    getServices(),
    getInventory(),
    getWorkshopMargin(),
  ]);

  const inventoryCatalog = spareParts.map((part) => ({
    id: part.id,
    nama: part.nama,
    SKU: part.SKU,
    harga_jual: Number(part.harga_jual),
    stok: part.stok,
  }));

  return (
    <JasaWrapper
      initialServices={services}
      inventoryCatalog={inventoryCatalog}
      marginPersen={marginPersen}
      activeStaff={{ nama: access.user.nama, peran: access.user.peran }}
      allowedFeatures={access.allowedFeatures}
      canManage={access.canManage}
    />
  );
}
