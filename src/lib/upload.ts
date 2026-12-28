"use client";
// Couche upload Bazookard — mode DÉMO.
// Aujourd'hui : compression côté client → data URL (localStorage).
// En prod : uploadImage() enverra le fichier compressé vers Supabase Storage
// (URL signée + CDN) et renverra l'URL publique. Même signature.
import { supabaseEnabled, createClient } from "./supabase/client";

export interface UploadOptions {
  maxSize?: number;   // côté le plus long, px
  quality?: number;   // 0..1
}

/** Redimensionne + compresse une image dans le navigateur (WebP, fallback JPEG). */
export function processImage(file: File, opts: UploadOptions = {}): Promise<string> {
  const { maxSize = 1280, quality = 0.82 } = opts;
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) { reject(new Error("Fichier non image")); return; }
    // GIF animé : ne JAMAIS passer par le canvas (cela aplatit l'animation sur 1 image).
    // On renvoie le fichier tel quel (data URL) pour préserver le mouvement.
    if (file.type === "image/gif") {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error("GIF illisible"));
      r.readAsDataURL(file);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const ratio = Math.min(1, maxSize / Math.max(img.width, img.height));
      const w = Math.round(img.width * ratio);
      const h = Math.round(img.height * ratio);
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("Canvas indisponible")); return; }
      ctx.drawImage(img, 0, 0, w, h);
      // WebP si supporté, sinon JPEG
      let out = canvas.toDataURL("image/webp", quality);
      if (!out.startsWith("data:image/webp")) out = canvas.toDataURL("image/jpeg", quality);
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Image illisible")); };
    img.src = url;
  });
}

/** Envoie une image (data URL) vers Supabase Storage, avec réessais.
 *  En production on NE retombe PAS sur une data URL base64 : cela alourdit
 *  la carte (plusieurs centaines de Ko par image inlinée) et finit par faire
 *  échouer l'enregistrement. En cas d'échec réel, on lève une erreur visible. */
async function storageUpload(dataUrl: string, tag = ""): Promise<string> {
  const sb = createClient();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return dataUrl; // mode démo / non connecté : repli data URL
  const blob = await (await fetch(dataUrl)).blob();
  const ext = blob.type.includes("webp") ? "webp"
    : blob.type.includes("png") ? "png"
    : blob.type.includes("gif") ? "gif" : "jpg";
  let lastErr = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const path = `${u.user.id}/${Date.now()}-${tag}${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb.storage.from("karte-images").upload(path, blob, { contentType: blob.type, upsert: false });
    if (!error) return sb.storage.from("karte-images").getPublicUrl(path).data.publicUrl;
    lastErr = error.message || String(error);
  }
  throw new Error("Échec de l'envoi de l'image vers le stockage. " + lastErr);
}

/** Point d'entrée unique : Supabase Storage si configuré, sinon data URL (démo). */
export async function uploadImage(file: File, opts?: UploadOptions): Promise<string> {
  const dataUrl = await processImage(file, opts);
  if (!supabaseEnabled()) return dataUrl;
  return storageUpload(dataUrl);
}

/** Envoie une image déjà recadrée (data URL) : Storage si configuré, sinon telle quelle. */
export async function uploadDataUrl(dataUrl: string): Promise<string> {
  if (!supabaseEnabled()) return dataUrl;
  return storageUpload(dataUrl, "crop-");
}
