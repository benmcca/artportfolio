export type ArtImage = {
  type: "image";
  url: string;
  visible?: boolean;
  hidden?: boolean;
};

export type ArtYouTube = {
  type: "youtube";
  url: string;
  visible?: boolean;
  hidden?: boolean;
};

export type ArtMedia = string | ArtImage | ArtYouTube;

export type ArtWithMedia = {
  images: ArtMedia[];
  galleryImage?: string;
};

function addImageKitTransform(url: string, transform: string) {
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(url);
  } catch {
    return url;
  }

  if (parsedUrl.hostname !== "ik.imagekit.io") {
    return url;
  }

  const existingTransform = parsedUrl.searchParams.get("tr");
  parsedUrl.searchParams.set(
    "tr",
    [existingTransform, transform].filter(Boolean).join(","),
  );
  return parsedUrl.toString();
}

export function isImageKitUrl(url: string) {
  try {
    return new URL(url).hostname === "ik.imagekit.io";
  } catch {
    return false;
  }
}

export function getImageKitImageUrl(url: string, width: number) {
  return addImageKitTransform(url, `w-${width}`);
}

export function getImageKitBlurUrl(url: string) {
  return addImageKitTransform(url, "w-24,q-20,bl-10");
}

export function getYouTubeVideoId(url: string) {
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(url);
  } catch {
    return null;
  }

  if (parsedUrl.hostname === "youtu.be") {
    return parsedUrl.pathname.slice(1);
  }

  if (
    parsedUrl.hostname === "www.youtube.com" ||
    parsedUrl.hostname === "youtube.com" ||
    parsedUrl.hostname === "m.youtube.com"
  ) {
    if (parsedUrl.pathname === "/watch") {
      return parsedUrl.searchParams.get("v");
    }

    const [section, videoId] = parsedUrl.pathname.split("/").filter(Boolean);
    if (
      videoId &&
      (section === "shorts" ||
        section === "embed" ||
        section === "live" ||
        section === "v")
    ) {
      return videoId;
    }
  }

  return null;
}

export function isYouTubeShort(url: string) {
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname;
    const isYouTubeHost =
      hostname === "www.youtube.com" ||
      hostname === "youtube.com" ||
      hostname === "m.youtube.com";
    if (!isYouTubeHost) return false;

    const [section] = parsedUrl.pathname.split("/").filter(Boolean);
    return section === "shorts";
  } catch {
    return false;
  }
}

export function getVisibleArtMedia(art: ArtWithMedia) {
  return art.images.filter((media) => {
    if (typeof media === "string") return true;
    return media.visible !== false && !media.hidden;
  });
}

export function getGalleryImage(art: ArtWithMedia) {
  const imageMedia = art.images.filter(
    (media): media is string | ArtImage =>
      typeof media === "string" || media.type === "image",
  );
  const visibleImageMedia = getVisibleArtMedia(art).filter(
    (media): media is string | ArtImage =>
      typeof media === "string" || media.type === "image",
  );

  return (
    imageMedia.find((media) =>
      typeof media === "string"
        ? media === art.galleryImage
        : media.url === art.galleryImage,
    ) ??
    visibleImageMedia[0] ??
    imageMedia[0]
  );
}
