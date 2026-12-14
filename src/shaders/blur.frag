varying vec2 vUv;
uniform sampler2D source;
uniform vec2 offset;
uniform bool threshold;
void main() {

  vec3 sum = vec3(0.0);
  for(int i=-1; i<=1; i++) {
    for(int j=-1; j<=1; j++) {
      vec2 p = vec2(float(i),float(j));
      sum += texture2D(source,vUv+p*offset*1.18).rgb * (i==0 ? 0.5 : 0.25) * (j==0 ? 0.5 : 0.25);
    }
  }
  if (threshold) sum *= smoothstep(0.08,1.4,sum.r);
  gl_FragColor = vec4(sum,1.0);
}
