varying vec2 vUv;
uniform sampler2D hdr, glow[6];
uniform float exposure, bloom;
uniform int levels;

vec3 soft(sampler2D level) {
  vec2 p = 0.5/vec2(textureSize(level,0));
  vec2 q = vec2(-p.x,p.y);
  return 0.25 * (texture2D(level,vUv+p).rgb + texture2D(level,vUv-p).rgb +
    texture2D(level,vUv+q).rgb + texture2D(level,vUv-q).rgb);
}
void main() {
  vec3 light = texture2D(hdr,vUv).rgb;
  if (bloom > 0.0) {
    vec3 sum = soft(glow[0])*0.11 + soft(glow[1])*0.13
      + soft(glow[2])*0.17 + soft(glow[3])*0.22;
    if (levels > 4) sum += soft(glow[4])*0.21;
    if (levels > 5) sum += soft(glow[5])*0.16;
    light += sum * bloom * vec3(1.0,0.52,0.23);
  }
  vec3 colour = exposure*light;
  gl_FragColor = vec4(colour/(1.0+colour),1.0);
  #include <colorspace_fragment>
}
