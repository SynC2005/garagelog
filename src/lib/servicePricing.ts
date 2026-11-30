export interface ServiceMaterialItem {
  id?: number;
  sukuCadangId: number | null;
  nama: string;
  jumlah: number;
  hargaSatuan: number;
}

export interface ServiceCatalogItem {
  id: number;
  nama: string;
  deskripsi: string | null;
  biaya_jasa: number;
  harga_dasar: number;
  bahanJasa: {
    id: number;
    sukuCadangId: number | null;
    nama: string;
    jumlah: number;
    harga_satuan: number;
  }[];
}

export interface ServicePriceBreakdown {
  totalBahan: number;
  biayaJasa: number;
  subtotalModal: number;
  marginPersen: number;
  nominalMargin: number;
  hargaAkhir: number;
}

export const DEFAULT_MARGIN_PERSEN = 20;

export function calculateServicePriceBreakdown(params: {
  materials: { jumlah: number; hargaSatuan: number }[];
  biayaJasa: number;
  marginPersen: number;
}): ServicePriceBreakdown {
  const totalBahan = params.materials.reduce((sum, item) => {
    const qty = Math.max(1, Math.round(Number(item.jumlah) || 1));
    const unitPrice = Math.max(0, Number(item.hargaSatuan) || 0);
    return sum + unitPrice * qty;
  }, 0);

  const biayaJasa = Math.max(0, Number(params.biayaJasa) || 0);
  const subtotalModal = totalBahan + biayaJasa;
  const marginPersen = Math.max(0, Number(params.marginPersen) || 0);
  const nominalMargin = Math.round((subtotalModal * marginPersen) / 100);
  const hargaAkhir = Math.round(subtotalModal + nominalMargin);

  return {
    totalBahan,
    biayaJasa,
    subtotalModal,
    marginPersen,
    nominalMargin,
    hargaAkhir,
  };
}

