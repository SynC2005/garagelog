import { NextResponse } from "next/server";
import { PeranUser } from "@prisma/client";
import { prisma } from "@/server/db";
import { requireActionPermission } from "@/server/services/auth/rbacService";
import {
  MAX_PROGRESS_PHOTO_BYTES,
  uploadProgressPhotoToBucket,
} from "@/server/services/storage/storageService";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    let actor;
    try {
      actor = await requireActionPermission("tugas", "kelola");
    } catch (authError: unknown) {
      const msg =
        authError instanceof Error ? authError.message : "Akses ditolak.";
      const status = msg.includes("Akses ditolak") ? 403 : 401;
      return NextResponse.json({ success: false, error: msg }, { status });
    }

    const formData = await request.formData();
    const rawFile = formData.get("file");
    const rawStageId = formData.get("tahapPesananId");

    if (!(rawFile instanceof File)) {
      return NextResponse.json(
        { success: false, error: "File foto progres wajib dilampirkan." },
        { status: 400 }
      );
    }

    const tahapPesananId = Number(rawStageId);
    if (!Number.isInteger(tahapPesananId) || tahapPesananId <= 0) {
      return NextResponse.json(
        { success: false, error: "ID tahap pengerjaan tidak valid." },
        { status: 400 }
      );
    }

    const stage = await prisma.tahapPesanan.findUnique({
      where: { id: tahapPesananId },
      select: { id: true, pesananId: true },
    });
    if (!stage) {
      return NextResponse.json(
        { success: false, error: "Tahap pengerjaan tidak ditemukan." },
        { status: 404 }
      );
    }

    if (actor.peran === PeranUser.Montir) {
      const rows = await prisma.$queryRaw<{ montir_id: number | null }[]>`
        SELECT montir_id
        FROM public.pesanan
        WHERE id = ${stage.pesananId}::int
      `;
      if ((rows[0]?.montir_id ?? null) !== actor.id) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Akses ditolak: Anda hanya dapat mengunggah foto untuk tugas yang ditugaskan kepada Anda.",
          },
          { status: 403 }
        );
      }
    }

    if (rawFile.size <= 0) {
      return NextResponse.json(
        { success: false, error: "Berkas foto kosong." },
        { status: 400 }
      );
    }

    if (rawFile.size > MAX_PROGRESS_PHOTO_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: "Ukuran foto melebihi batas maksimal 5 MB.",
        },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await rawFile.arrayBuffer());
    const uploaded = await uploadProgressPhotoToBucket({
      bytes,
      declaredMimeType: rawFile.type || undefined,
      pesananId: stage.pesananId,
      tahapPesananId: stage.id,
    });

    return NextResponse.json({ success: true, data: uploaded }, { status: 201 });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Terjadi kesalahan saat mengunggah foto progres.";
    const status = message.includes("belum diatur") ? 503 : 400;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

