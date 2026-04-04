// AI-assisted (Claude): helped with PixelRatio rounding approach for pixel-perfect scaling
// Prompt: "I'm building a scaling utility for my React Native app targeting 390x844 base.
//          How can I use PixelRatio to avoid sub-pixel rendering issues in the scale functions?"
// responsive scaling utils, base design: 390x844
import { Dimensions, PixelRatio } from "react-native";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

const BASE_WIDTH = 390;
const BASE_HEIGHT = 844;

// horizontal scaling
export const scale = (size) =>
  Math.round(
    PixelRatio.roundToNearestPixel(size * (SCREEN_WIDTH / BASE_WIDTH)),
  );

// vertical scaling
export const verticalScale = (size) =>
  Math.round(
    PixelRatio.roundToNearestPixel(size * (SCREEN_HEIGHT / BASE_HEIGHT)),
  );

// moderate scaling for fonts (factor=0.5 by default)
export const moderateScale = (size, factor = 0.5) =>
  Math.round(
    PixelRatio.roundToNearestPixel(size + (scale(size) - size) * factor),
  );

export { SCREEN_WIDTH, SCREEN_HEIGHT };
