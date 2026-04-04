// AI-assisted (Claude Code): helped with the trigonometric positioning of dots along an arc
// Prompt: "I want to render 30 small dots arranged in a 240-degree arc to show a progress gauge.
//          How do I calculate x,y positions using cos/sin from a start angle?"
import React from "react";
import { View } from "react-native";
import { scale as rs } from "../utils/responsive";

const ARC_SIZE = rs(180);
const ARC_STROKE = rs(11);

export default function CarbonArc({ score, maxScore = 25, color }) {
  const pct = Math.min(Math.max(score / maxScore, 0), 1);
  const segments = 30;
  const filledCount = Math.round(pct * segments);
  const radius = ARC_SIZE / 2 - ARC_STROKE;
  const startDeg = 150;
  const totalDeg = 240;

  return (
    <View
      style={{
        width: ARC_SIZE,
        height: ARC_SIZE,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {Array.from({ length: segments }).map((_, i) => {
        const angleDeg = startDeg + (i / (segments - 1)) * totalDeg;
        const rad = (angleDeg * Math.PI) / 180;
        const x = radius * Math.cos(rad);
        const y = radius * Math.sin(rad);
        return (
          <View
            key={i}
            style={{
              position: "absolute",
              width: ARC_STROKE,
              height: ARC_STROKE,
              borderRadius: ARC_STROKE / 2,
              backgroundColor: i < filledCount ? color : "#E8E8E8",
              left: ARC_SIZE / 2 - ARC_STROKE / 2 + x,
              top: ARC_SIZE / 2 - ARC_STROKE / 2 + y,
            }}
          />
        );
      })}
    </View>
  );
}

export { ARC_SIZE };
