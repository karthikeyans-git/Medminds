import React from 'react';

// SVG Tag Polyfill for React Native Native Runtime (Expo Go Android / iOS)
if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
  try {
    const svgName = 'react-native-svg';
    const SvgModule = require(svgName);
    const SvgComponent = SvgModule.default || SvgModule.Svg || SvgModule;

    const tagMap = {
      svg: SvgComponent,
      path: SvgModule.Path,
      circle: SvgModule.Circle,
      rect: SvgModule.Rect,
      line: SvgModule.Line,
      polyline: SvgModule.Polyline,
      polygon: SvgModule.Polygon,
      g: SvgModule.G,
      defs: SvgModule.Defs,
      use: SvgModule.Use,
      clippath: SvgModule.ClipPath,
      stop: SvgModule.Stop,
      lineargradient: SvgModule.LinearGradient,
      radialgradient: SvgModule.RadialGradient,
      text: SvgModule.Text,
      tspan: SvgModule.TSpan
    };

    const originalCreateElement = React.createElement;
    React.createElement = function (type, props, ...children) {
      if (typeof type === 'string' && tagMap[type.toLowerCase()]) {
        const NativeSvgComponent = tagMap[type.toLowerCase()];
        const cleanProps = { ...props };
        if (cleanProps) {
          delete cleanProps.xmlns;
          delete cleanProps.xmlnsXlink;
          if (cleanProps.strokeWidth !== undefined) {
            cleanProps.strokeWidth = String(cleanProps.strokeWidth);
          }
        }
        return originalCreateElement(NativeSvgComponent, cleanProps, ...children);
      }
      return originalCreateElement(type, props, ...children);
    };
  } catch (err) {
    console.warn('[SVG Polyfill] Warning:', err);
  }
}
