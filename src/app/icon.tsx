import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, background: "#7041de", borderRadius: 15, width: "100%", height: "100%" }}>
      {[13, 25, 35, 21, 13].map((height, index) => <div key={index} style={{ width: 4, height, background: "#fff", borderRadius: 4 }} />)}
    </div>,
    size,
  );
}
