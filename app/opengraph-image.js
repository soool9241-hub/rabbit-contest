import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "달토끼집 자랑 경진대회";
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
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #0f0a1e 0%, #1a1040 50%, #2d1b69 100%)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* 별 장식 */}
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              width: `${2 + Math.random() * 3}px`,
              height: `${2 + Math.random() * 3}px`,
              background: "white",
              borderRadius: "50%",
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              opacity: 0.3 + Math.random() * 0.5,
            }}
          />
        ))}

        {/* 달 */}
        <div
          style={{
            width: 120,
            height: 120,
            borderRadius: "50%",
            background: "linear-gradient(135deg, #fde68a, #fbbf24, #f59e0b)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 24,
            boxShadow: "0 0 60px rgba(251, 191, 36, 0.4)",
          }}
        >
          <span style={{ fontSize: 60 }}>🐰</span>
        </div>

        {/* 타이틀 */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span
            style={{
              fontSize: 28,
              fontWeight: 700,
              color: "#fbbf24",
              letterSpacing: "0.05em",
            }}
          >
            조립공간
          </span>
          <span
            style={{
              fontSize: 48,
              fontWeight: 800,
              background: "linear-gradient(135deg, #fde68a, #fbbf24, #f59e0b)",
              backgroundClip: "text",
              color: "transparent",
              textAlign: "center",
              lineHeight: 1.3,
            }}
          >
            🌕 달토끼집 자랑 경진대회 🏠
          </span>
        </div>

        {/* 설명 */}
        <p
          style={{
            fontSize: 22,
            color: "rgba(255,255,255,0.6)",
            marginTop: 20,
            textAlign: "center",
            lineHeight: 1.5,
          }}
        >
          🏅 최다 득표 작품에 원데이 워크샵 무료 초대!
          <br />
          🎉 투표 참여자 추첨을 통해 선물 증정!
        </p>

        {/* 하단 배지 */}
        <div
          style={{
            display: "flex",
            gap: 16,
            marginTop: 32,
          }}
        >
          {["📸 응모~3.4 12시", "🗳️ 투표 1인3표", "🏆 3.5 발표"].map((text) => (
            <div
              key={text}
              style={{
                padding: "10px 24px",
                background: "rgba(255,255,255,0.1)",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.15)",
                color: "rgba(255,255,255,0.8)",
                fontSize: 18,
                fontWeight: 600,
              }}
            >
              {text}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
