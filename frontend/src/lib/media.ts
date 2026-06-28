// expo-media-library + expo-image-manipulator helpers.
// These work on a real device / Expo Go. On web they degrade gracefully.

import * as MediaLibrary from "expo-media-library";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as FileSystem from "expo-file-system/legacy";

export type GalleryAsset = {
  id: string;
  uri: string;
  mediaType: MediaLibrary.MediaTypeValue;
  width: number;
  height: number;
  duration: number;
  creationTime: number;
  filename: string;
};

const ALBUM = "IACam Edge AI";

export async function fetchAssets(
  filter: "all" | "photo" | "video",
  after?: string,
  pageSize = 60,
): Promise<{ assets: GalleryAsset[]; endCursor: string; hasNextPage: boolean }> {
  const mediaType =
    filter === "photo"
      ? [MediaLibrary.MediaType.photo]
      : filter === "video"
        ? [MediaLibrary.MediaType.video]
        : [MediaLibrary.MediaType.photo, MediaLibrary.MediaType.video];

  const res = await MediaLibrary.getAssetsAsync({
    first: pageSize,
    after,
    mediaType,
    sortBy: [MediaLibrary.SortBy.creationTime],
  });
  return {
    assets: res.assets.map((a) => ({
      id: a.id,
      uri: a.uri,
      mediaType: a.mediaType,
      width: a.width,
      height: a.height,
      duration: a.duration,
      creationTime: a.creationTime,
      filename: a.filename,
    })),
    endCursor: res.endCursor,
    hasNextPage: res.hasNextPage,
  };
}

export async function saveToGallery(uri: string): Promise<MediaLibrary.Asset> {
  const asset = await MediaLibrary.createAssetAsync(uri);
  try {
    const album = await MediaLibrary.getAlbumAsync(ALBUM);
    if (album == null) {
      await MediaLibrary.createAlbumAsync(ALBUM, asset, false);
    } else {
      await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
    }
  } catch {
    // album grouping is best-effort; the asset is already saved
  }
  return asset;
}

// Download a remote (upscaled) image to a local file, then save to gallery.
export async function downloadAndSave(url: string, name = "iacam_ai"): Promise<string> {
  const ext = url.includes(".png") ? "png" : "jpg";
  const dest = `${FileSystem.cacheDirectory}${name}_${Date.now()}.${ext}`;
  const { uri } = await FileSystem.downloadAsync(url, dest);
  await saveToGallery(uri);
  return uri;
}

// Resize + JPEG-encode + base64 for upload. Keeps payload reasonable so a 4×
// upscale lands at a sane output size and fal cost/time stay low.
export async function prepareForUpload(
  uri: string,
  maxDim = 1536,
): Promise<{ base64: string; width: number; height: number }> {
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize({ width: maxDim }); // height auto, only downsizes via renderer
  const ref = await ctx.renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  return { base64: out.base64 ?? "", width: out.width, height: out.height };
}

export async function readBase64(uri: string): Promise<string> {
  return FileSystem.readAsStringAsync(uri, { encoding: "base64" });
}
