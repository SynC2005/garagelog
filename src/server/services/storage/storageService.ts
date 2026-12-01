import crypto from "node:crypto";

export const PROGRESS_BUCKET_NAME = "progres-pengerjaan";
export const MAX_PROGRESS_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB (FR-21)

export const ALLOWED_PROGRESS_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedProgressMime = (typeof ALLOWED_PROGRESS_MIME_TYPES)[number];

const MIME_TO_EXTENSION: Record<AllowedProgressMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface UploadedProgressPhoto {
  url: string;
  path: string;
  mimeType: AllowedProgressMime;
  size: number;
}

/**
 * Deteksi MIME aktual gambar berdasarkan magic bytes (header file biner)
 * agar tidak mudah dipalsukan lewat header Content-Type atau ekstensi nama file.
 */
export function detectImageMimeFromBytes(
  bytes: Uint8Array
): AllowedProgressMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

function extractProjectRefFromDbUrl(dbUrl: string | undefined): string | null {
  if (!dbUrl) return null;
  const directMatch = /db\.([a-z0-9]{15,30})\.supabase\.co/i.exec(dbUrl);
  if (directMatch) return directMatch[1];
  const poolerMatch = /postgres\.([a-z0-9]{15,30})[:@]/i.exec(dbUrl);
  if (poolerMatch) return poolerMatch[1];
  return null;
}

function extractProjectRefFromJwt(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8")
    ) as { ref?: string };
    return typeof payload.ref === "string" && /^[a-z0-9]{15,30}$/i.test(payload.ref)
      ? payload.ref
      : null;
  } catch {
    return null;
  }
}

function resolveSupabaseUrl(serviceKey: string): string {
  const explicitUrl = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  if (explicitUrl) return explicitUrl;

  const ref =
    extractProjectRefFromDbUrl(process.env.DIRECT_URL) ||
    extractProjectRefFromDbUrl(process.env.DATABASE_URL) ||
    extractProjectRefFromJwt(serviceKey) ||
    extractProjectRefFromJwt(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  return ref ? `https://${ref}.supabase.co` : "";
}

function getSupabaseStorageConfig(): {
  supabaseUrl: string;
  serviceKey: string;
} {
  const serviceKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();
  const supabaseUrl = resolveSupabaseUrl(serviceKey);

  if (!supabaseUrl) {
    throw new Error(
      "Konfigurasi NEXT_PUBLIC_SUPABASE_URL (atau SUPABASE_URL) belum tersedia di environment server."
    );
  }
  if (!serviceKey) {
    throw new Error(
      "Konfigurasi kunci server SUPABASE_SERVICE_ROLE_KEY (atau SUPABASE_SECRET_KEY) belum diatur di environment."
    );
  }

  return { supabaseUrl, serviceKey };
}

export async function uploadProgressPhotoToBucket(params: {
  bytes: Uint8Array;
  declaredMimeType?: string;
  pesananId: number;
  tahapPesananId: number;
}): Promise<UploadedProgressPhoto> {
  const { bytes, declaredMimeType, pesananId, tahapPesananId } = params;

  if (bytes.byteLength === 0) {
    throw new Error("Berkas gambar kosong atau tidak terbaca.");
  }

  if (bytes.byteLength > MAX_PROGRESS_PHOTO_BYTES) {
    throw new Error("Ukuran foto melebihi batas maksimal 5 MB.");
  }

  const detectedMime = detectImageMimeFromBytes(bytes);
  if (!detectedMime) {
    throw new Error(
      "Format gambar tidak didukung. Gunakan file JPG, PNG, atau WebP yang valid."
    );
  }

  if (
    declaredMimeType &&
    !ALLOWED_PROGRESS_MIME_TYPES.includes(
      declaredMimeType as AllowedProgressMime
    ) &&
    declaredMimeType !== "image/jpg"
  ) {
    throw new Error(
      "Tipe berkas tidak diizinkan. Gunakan format JPG, PNG, atau WebP."
    );
  }

  const { supabaseUrl, serviceKey } = getSupabaseStorageConfig();
  const safeOrderId = Math.max(1, Math.trunc(pesananId));
  const safeStageId = Math.max(1, Math.trunc(tahapPesananId));
  const ext = MIME_TO_EXTENSION[detectedMime];
  const objectPath = `pesanan-${safeOrderId}/tahap-${safeStageId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

  const uploadEndpoint = `${supabaseUrl}/storage/v1/object/${PROGRESS_BUCKET_NAME}/${objectPath}`;
  const response = await fetch(uploadEndpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      "Content-Type": detectedMime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "x-upsert": "false",
    },
    body: Buffer.from(bytes),
  });

  if (!response.ok) {
    let details = `HTTP ${response.status}`;
    try {
      const errJson = (await response.json()) as {
        message?: string;
        error?: string;
      };
      details = errJson.message || errJson.error || details;
    } catch {
      // ignore non-json body
    }
    throw new Error(`Gagal mengunggah foto ke bucket penyimpanan: ${details}`);
  }

  const publicUrl = `${supabaseUrl}/storage/v1/object/public/${PROGRESS_BUCKET_NAME}/${objectPath}`;

  return {
    url: publicUrl,
    path: objectPath,
    mimeType: detectedMime,
    size: bytes.byteLength,
  };
}

