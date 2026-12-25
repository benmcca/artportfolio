"use client";

import Image from "next/image";
import { useEffect, useState, useTransition } from "react";
import { reorderPinnedArtwork } from "../app/admin/artwork/actions";
import { getGalleryImage } from "../utils/artMedia";
import type { ArtMedia } from "../utils/artMedia";

export type PinnedArtworkItem = {
  id: number;
  title: string;
  images: ArtMedia[];
  galleryImage?: string;
  visible: boolean;
};

export default function PinnedArtworkManager({
  artwork,
}: {
  artwork: PinnedArtworkItem[];
}) {
  const [selectedArtworkId, setSelectedArtworkId] = useState<number | null>(
    null,
  );
  const [isReordering, startReordering] = useTransition();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSelectedArtworkId(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function handleArtworkClick(artworkId: number) {
    if (isReordering) return;

    if (selectedArtworkId === null) {
      setSelectedArtworkId(artworkId);
      return;
    }

    if (selectedArtworkId === artworkId) {
      setSelectedArtworkId(null);
      return;
    }

    startReordering(() => {
      void reorderPinnedArtwork(selectedArtworkId, artworkId).then(
        () => setSelectedArtworkId(null),
        () => setSelectedArtworkId(null),
      );
    });
  }

  return (
    <section className="rounded-lg border border-sidebar-border bg-sidebar p-5">
      <h2 className="text-xl font-bold text-foreground">Pinned</h2>
      {artwork.length === 0 ? (
        <p className="mt-5 text-sm text-muted-foreground">
          Pin posts from the list to keep them at the top of the gallery.
        </p>
      ) : (
        <fieldset disabled={isReordering} className="mt-5 min-w-0">
          <legend className="sr-only">Pinned artwork order</legend>
          {artwork.map((item, index) => {
            const galleryImage = getGalleryImage(item);
            const imageUrl =
              typeof galleryImage === "string"
                ? galleryImage
                : galleryImage?.url;
            const isSelected = selectedArtworkId === item.id;

            return (
              <div key={item.id}>
                {index > 0 && (
                  <div className="my-1 border-t border-sidebar-border" />
                )}
                <button
                  type="button"
                  onClick={() => handleArtworkClick(item.id)}
                  disabled={isReordering}
                  aria-pressed={isSelected}
                  aria-label={
                    isSelected
                      ? `${item.title} selected. Click another pinned post to move it, or press Escape to cancel.`
                      : `Select ${item.title} to rearrange`
                  }
                  className={`flex w-full items-center gap-3 rounded px-2 py-1 text-left transition-colors hover:bg-sidebar-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-wait ${
                    isSelected
                      ? "border border-dashed border-focus-ring"
                      : "border border-transparent"
                  } ${item.visible ? "" : "opacity-55"}`}
                >
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-surface">
                    {imageUrl && (
                      <Image
                        src={imageUrl}
                        alt=""
                        fill
                        className="object-cover"
                        sizes="40px"
                      />
                    )}
                  </div>
                  <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                    {item.title}
                  </span>
                </button>
              </div>
            );
          })}
        </fieldset>
      )}
    </section>
  );
}
