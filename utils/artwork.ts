import type { ArtMedia } from "./artMedia";

export type Artwork = {
  id: number;
  title: string;
  date: string;
  medium?: string;
  description: string;
  ctaLabel?: string;
  ctaLink?: string;
  images: ArtMedia[];
  galleryImage?: string;
  visible: boolean;
  pinned: boolean;
  pinOrder: number | null;
  categories: number[];
};

export type ArtCategory = {
  id: number;
  name: string;
  sort_order: number;
};
