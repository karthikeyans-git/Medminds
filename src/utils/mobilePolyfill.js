import React from 'react';

// Comprehensive HTML & SVG Element Adapter for React Native Native Runtime (Expo Go Android / iOS)
if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
  try {
    const rnName = 'react-native';
    const RN = require(rnName);
    const { View, Text, TouchableOpacity, TextInput, Image } = RN;

    let SvgModule = null;
    try {
      const svgName = 'react-native-svg';
      SvgModule = require(svgName);
    } catch (e) {}

    const SvgComponent = SvgModule ? (SvgModule.default || SvgModule.Svg || SvgModule) : View;

    const elementMap = {
      // Layout Containers -> View
      div: View,
      header: View,
      main: View,
      footer: View,
      section: View,
      article: View,
      form: View,
      nav: View,
      aside: View,
      ul: View,
      ol: View,
      li: View,
      table: View,
      thead: View,
      tbody: View,
      tr: View,
      th: View,
      td: View,

      // Typography & Text -> Text
      span: Text,
      p: Text,
      h1: Text,
      h2: Text,
      h3: Text,
      h4: Text,
      h5: Text,
      h6: Text,
      label: Text,
      strong: Text,
      b: Text,
      em: Text,
      i: Text,
      code: Text,

      // Interactive Controls -> TouchableOpacity / TextInput
      button: TouchableOpacity,
      a: TouchableOpacity,
      input: TextInput,
      textarea: TextInput,
      select: View,
      option: Text,

      // Media -> Image
      img: Image,

      // SVG Elements -> react-native-svg
      ...(SvgModule ? {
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
      } : {})
    };

    const originalCreateElement = React.createElement;
    React.createElement = function (type, props, ...children) {
      if (typeof type === 'string') {
        const lowerType = type.toLowerCase();
        if (elementMap[lowerType]) {
          const NativeComponent = elementMap[lowerType];
          const cleanProps = { ...props };

          if (cleanProps) {
            if (cleanProps.onClick && !cleanProps.onPress) {
              cleanProps.onPress = cleanProps.onClick;
            }

            if (cleanProps.onChange && !cleanProps.onChangeText && (lowerType === 'input' || lowerType === 'textarea')) {
              const origOnChange = cleanProps.onChange;
              cleanProps.onChangeText = (text) => origOnChange({ target: { value: text } });
            }

            if (lowerType === 'img' && cleanProps.src && !cleanProps.source) {
              cleanProps.source = typeof cleanProps.src === 'string' ? { uri: cleanProps.src } : cleanProps.src;
            }

            delete cleanProps.className;
            delete cleanProps.onClick;
            delete cleanProps.href;
            delete cleanProps.xmlns;
            delete cleanProps.xmlnsXlink;
          }

          return originalCreateElement(NativeComponent, cleanProps, ...children);
        }
      }
      return originalCreateElement(type, props, ...children);
    };
  } catch (err) {
    console.warn('[Mobile Polyfill] Warning:', err);
  }
}
