import { ImageResponse } from "next/og";

export const alt = "Unsaid. Write what you never said.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 96,
          background: "#fcfbf9",
          color: "#1c1917",
        }}
      >
        <div style={{ fontSize: 150, letterSpacing: -6 }}>Unsaid</div>
        <div style={{ marginTop: 24, fontSize: 44, color: "#57534e" }}>
          Write what you never said. No names. No judgments.
        </div>
      </div>
    ),
    size,
  );
}
