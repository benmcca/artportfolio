"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../../utils/supabase/server";
import {
  parseArtworkFormData,
  validateArtwork,
  type ArtworkFormState,
} from "../../../utils/validation/artwork";

async function getAdminClient() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const userEmail = data.user?.email?.toLowerCase();

  return userEmail && adminEmail && userEmail === adminEmail ? supabase : null;
}

async function saveCategories(
  supabase: NonNullable<Awaited<ReturnType<typeof getAdminClient>>>,
  artworkId: number,
  categories: number[],
) {
  if (categories.length === 0) return;

  const { error } = await supabase.from("artwork_categories").insert(
    categories.map((categoryId) => ({
      artwork_id: artworkId,
      category_id: categoryId,
    })),
  );

  if (error)
    throw new Error(`Unable to save artwork categories: ${error.message}`);
}

export async function createArtwork(
  _previousState: ArtworkFormState,
  formData: FormData,
): Promise<ArtworkFormState> {
  const values = parseArtworkFormData(formData);
  const validation = validateArtwork(values);
  if (validation.fieldErrors) return validation;

  const supabase = await getAdminClient();
  if (!supabase) return { error: "You are not authorized to do that." };

  const { data, error } = await supabase
    .from("artwork")
    .insert({
      title: values.title,
      date: values.date,
      medium: values.medium || null,
      description: values.description,
      cta_label: values.ctaLabel || null,
      cta_link: values.ctaLink || null,
      images: values.images,
      gallery_image: values.galleryImage || null,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  await saveCategories(supabase, data.id, values.categories);
  redirect("/admin");
}

export async function updateArtwork(
  _previousState: ArtworkFormState,
  formData: FormData,
): Promise<ArtworkFormState> {
  const artworkId = Number(formData.get("id"));
  if (!Number.isInteger(artworkId) || artworkId <= 0) {
    return { error: "The artwork id is invalid." };
  }

  const values = parseArtworkFormData(formData);
  const validation = validateArtwork(values);
  if (validation.fieldErrors) return validation;

  const supabase = await getAdminClient();
  if (!supabase) return { error: "You are not authorized to do that." };

  const { error } = await supabase
    .from("artwork")
    .update({
      title: values.title,
      date: values.date,
      medium: values.medium || null,
      description: values.description,
      cta_label: values.ctaLabel || null,
      cta_link: values.ctaLink || null,
      images: values.images,
      gallery_image: values.galleryImage || null,
    })
    .eq("id", artworkId);

  if (error) return { error: error.message };

  const { error: categoryDeleteError } = await supabase
    .from("artwork_categories")
    .delete()
    .eq("artwork_id", artworkId);

  if (categoryDeleteError) return { error: categoryDeleteError.message };
  await saveCategories(supabase, artworkId, values.categories);
  redirect("/admin");
}

export async function deleteArtwork(artworkId: number) {
  const supabase = await getAdminClient();
  if (!supabase) throw new Error("You are not authorized to do that.");

  const { error } = await supabase.from("artwork").delete().eq("id", artworkId);
  if (error) throw new Error(error.message);
  redirect("/admin");
}

async function compactPinnedArtworkOrder(
  supabase: NonNullable<Awaited<ReturnType<typeof getAdminClient>>>,
) {
  const { data: pinnedArtwork, error } = await supabase
    .from("artwork")
    .select("id")
    .eq("pinned", true)
    .order("pin_order", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw new Error(error.message);

  const updates = (pinnedArtwork ?? []).map((item, index) =>
    supabase
      .from("artwork")
      .update({ pin_order: index + 1 })
      .eq("id", item.id),
  );
  const results = await Promise.all(updates);
  const updateError = results.find((result) => result.error)?.error;
  if (updateError) throw new Error(updateError.message);
}

export async function toggleArtworkPin(artworkId: number) {
  if (!Number.isInteger(artworkId) || artworkId <= 0) {
    throw new Error("The artwork id is invalid.");
  }

  const supabase = await getAdminClient();
  if (!supabase) throw new Error("You are not authorized to do that.");

  const { data: artwork, error: fetchError } = await supabase
    .from("artwork")
    .select("pinned")
    .eq("id", artworkId)
    .maybeSingle();
  if (fetchError) throw new Error(fetchError.message);
  if (!artwork) throw new Error("The artwork could not be found.");

  if (artwork.pinned) {
    const { error } = await supabase
      .from("artwork")
      .update({ pinned: false, pin_order: null })
      .eq("id", artworkId);
    if (error) throw new Error(error.message);
    await compactPinnedArtworkOrder(supabase);
    return;
  }

  const { data: lastPinned, error: lastPinnedError } = await supabase
    .from("artwork")
    .select("pin_order")
    .eq("pinned", true)
    .order("pin_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastPinnedError) throw new Error(lastPinnedError.message);

  const { error } = await supabase
    .from("artwork")
    .update({
      pinned: true,
      pin_order: (lastPinned?.pin_order ?? 0) + 1,
    })
    .eq("id", artworkId);
  if (error) throw new Error(error.message);
}

export async function reorderPinnedArtwork(
  artworkId: number,
  targetArtworkId: number,
) {
  if (
    !Number.isInteger(artworkId) ||
    artworkId <= 0 ||
    !Number.isInteger(targetArtworkId) ||
    targetArtworkId <= 0 ||
    artworkId === targetArtworkId
  ) {
    throw new Error("The artwork ids are invalid.");
  }

  const supabase = await getAdminClient();
  if (!supabase) throw new Error("You are not authorized to do that.");

  const { data: pinnedArtwork, error: pinnedArtworkError } = await supabase
    .from("artwork")
    .select("id")
    .eq("pinned", true)
    .order("pin_order", { ascending: true })
    .order("id", { ascending: true });
  if (pinnedArtworkError) throw new Error(pinnedArtworkError.message);

  const artworkIds = pinnedArtwork.map((item) => item.id);
  const sourceIndex = artworkIds.indexOf(artworkId);
  const targetIndex = artworkIds.indexOf(targetArtworkId);
  if (sourceIndex === -1 || targetIndex === -1) {
    throw new Error("The pinned artwork could not be found.");
  }

  const [movedArtwork] = artworkIds.splice(sourceIndex, 1);
  artworkIds.splice(artworkIds.indexOf(targetArtworkId), 0, movedArtwork);

  const updates = artworkIds.map((id, index) =>
    supabase
      .from("artwork")
      .update({ pin_order: index + 1 })
      .eq("id", id),
  );
  const results = await Promise.all(updates);
  const updateError = results.find((result) => result.error)?.error;
  if (updateError) throw new Error(updateError.message);

  redirect("/admin");
}

export async function toggleArtworkVisibility(artworkId: number) {
  if (!Number.isInteger(artworkId) || artworkId <= 0) {
    throw new Error("The artwork id is invalid.");
  }

  const supabase = await getAdminClient();
  if (!supabase) throw new Error("You are not authorized to do that.");

  const { data: artwork, error: fetchError } = await supabase
    .from("artwork")
    .select("visible")
    .eq("id", artworkId)
    .maybeSingle();
  if (fetchError) throw new Error(fetchError.message);
  if (!artwork) throw new Error("The artwork could not be found.");

  const { error } = await supabase
    .from("artwork")
    .update({ visible: !artwork.visible })
    .eq("id", artworkId);
  if (error) throw new Error(error.message);
}
