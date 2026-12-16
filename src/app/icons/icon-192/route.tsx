import { ImageResponse } from "next/og";
import { AppIconArtwork } from "@/lib/app-icon";

/** 192px PWA icon (Chrome installability), generated — no binary asset. */
export function GET() {
  return new ImageResponse(<AppIconArtwork />, { width: 192, height: 192 });
}
