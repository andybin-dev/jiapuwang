"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";

export type UploadedMemberImage = {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  createdAt: string | Date;
};

export type SelectedImagePreview = {
  name: string;
  size: number;
  lastModified: number;
  url: string;
};

const MAX_UPLOAD_SIZE_BYTES = 20 * 1024 * 1024;

export function useMemberImageWorkflow() {
  const [selectedImageFiles, setSelectedImageFiles] = useState<File[]>([]);

  const selectedImagePreviews = useMemo<SelectedImagePreview[]>(() => {
    return selectedImageFiles.map((file) => ({
      name: file.name,
      size: file.size,
      lastModified: file.lastModified,
      url: URL.createObjectURL(file),
    }));
  }, [selectedImageFiles]);

  useEffect(() => {
    return () => {
      for (const preview of selectedImagePreviews) {
        URL.revokeObjectURL(preview.url);
      }
    };
  }, [selectedImagePreviews]);

  function clearSelectedImages() {
    setSelectedImageFiles([]);
  }

  function handleImageFilesChange(event: ChangeEvent<HTMLInputElement>) {
    const pickedFiles = Array.from(event.target.files ?? []);

    if (pickedFiles.length === 0) {
      return { oversizeNames: [] as string[] };
    }

    const validFiles: File[] = [];
    const oversizeNames: string[] = [];

    for (const file of pickedFiles) {
      if (file.size > MAX_UPLOAD_SIZE_BYTES) {
        oversizeNames.push(file.name);
        continue;
      }
      validFiles.push(file);
    }

    setSelectedImageFiles((prev) => {
      const merged = [...prev];

      for (const file of validFiles) {
        const exists = merged.some(
          (current) =>
            current.name === file.name &&
            current.size === file.size &&
            current.lastModified === file.lastModified
        );

        if (!exists) {
          merged.push(file);
        }
      }

      return merged;
    });

    event.target.value = "";

    return { oversizeNames };
  }

  async function uploadAndBindMemberImages(memberId: string, note = "成员信息图片") {
    const uploadedItems: UploadedMemberImage[] = [];
    const failedNames: string[] = [];

    for (const file of selectedImageFiles) {
      const uploadData = new FormData();
      uploadData.append("file", file);

      const uploadResponse = await fetch("/api/materials/upload", {
        method: "POST",
        body: uploadData,
      });

      const uploadPayload = (await uploadResponse.json().catch(() => null)) as
        | {
            item?: UploadedMemberImage;
            message?: string;
          }
        | null;

      if (!uploadResponse.ok || !uploadPayload?.item) {
        failedNames.push(file.name);
        continue;
      }

      const bindResponse = await fetch(`/api/materials/${uploadPayload.item.id}/bind-member`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ memberId, note }),
      });

      if (!bindResponse.ok) {
        failedNames.push(file.name);
        continue;
      }

      uploadedItems.push(uploadPayload.item);
    }

    return {
      uploadedItems,
      uploadedCount: uploadedItems.length,
      failedNames,
    };
  }

  async function unbindMemberImage(memberId: string, imageId: string) {
    const response = await fetch(`/api/materials/${imageId}/unbind-member`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ memberId }),
    });

    const payload = (await response.json().catch(() => null)) as { message?: string } | null;

    return {
      ok: response.ok,
      message: payload?.message,
    };
  }

  return {
    selectedImageFiles,
    selectedImagePreviews,
    clearSelectedImages,
    handleImageFilesChange,
    uploadAndBindMemberImages,
    unbindMemberImage,
  };
}
