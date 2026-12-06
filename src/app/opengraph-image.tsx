import { ImageResponse } from "next/og";

// Imagen para enlaces compartidos y agentes (og:image) de todas las páginas.
export const alt = "Bookealo: reservas en línea en Panamá";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#000000",
          padding: "84px 96px",
          color: "#f5f5f7",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 18, height: 18, borderRadius: 9, background: "#2997ff" }} />
          <div style={{ fontSize: 30, color: "#86868b" }}>Panamá</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 132, fontWeight: 700, letterSpacing: -5, lineHeight: 1 }}>Bookealo</div>
          <div style={{ fontSize: 46, color: "#a1a1a6", marginTop: 26, letterSpacing: -1 }}>
            Reservas en línea en Panamá
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#86868b" }}>
          Canchas · Barberías · Spas · Clases · Limpieza · Mascotas
        </div>
      </div>
    ),
    size,
  );
}
