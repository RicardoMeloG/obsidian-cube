// A single sample with the finer mip can miss a stroke between pixels.
// As the camera retreats, cover the four quadrants of the pixel on the
// shown panel only. Weight colour by coverage to avoid dark transparent
// edges. At the front and on the other faces the original sample suffices.
export const FACE_MAP_FRAGMENT = `
#ifdef USE_MAP
  float retreat = smoothstep(8.25, 12.5, cameraPosition.z);
  if (mapBias < 0.0 && retreat > 0.0) {
    vec2 dx = dFdx(vMapUv);
    vec2 dy = dFdy(vMapUv);
    vec2 a = 0.25 * retreat * (dx + dy);
    vec2 b = 0.25 * retreat * (dx - dy);
    vec4 p = texture2D(map, vMapUv + a, mapBias);
    vec4 q = texture2D(map, vMapUv - a, mapBias);
    vec4 r = texture2D(map, vMapUv + b, mapBias);
    vec4 s = texture2D(map, vMapUv - b, mapBias);
    float alpha = p.a + q.a + r.a + s.a;
    vec3 ink = (p.rgb * p.a + q.rgb * q.a + r.rgb * r.a + s.rgb * s.a) / max(alpha, 0.001);
    alpha *= 0.25;
    float contrast = retreat * min(1.0, 220.0 * length(dx)) * smoothstep(0.02, 0.3, ink.g);
    alpha += contrast * alpha * (1.0 - alpha);
    diffuseColor *= vec4(ink, alpha);
  } else {
    diffuseColor *= texture2D(map, vMapUv, mapBias);
  }
#endif
`
