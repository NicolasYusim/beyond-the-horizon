varying vec2 vUv;

uniform sampler2D fan, noiseMap;
uniform vec2 resolution, centre, radii;
uniform vec3 eye, east, north;
uniform float span, clockTime, maxImpact, critical, distanceToEye;
uniform bool lensing;
uniform int samples;
const float PI = 3.14159265;
const float TAU = 2.0 * PI;

// Value noise with a smooth interpolation kernel, in lattice units.
vec4 cloud(vec2 p, float footprint) {
  vec2 f = fract(p);
  vec2 q = floor(p) + f*f*(3.0-2.0*f);
  return textureLod(noiseMap, (q+0.5)/512.0, log2(max(1.0, footprint))) - 0.5;
}

// One candidate per cell, inset far enough that its footprint fades
// before a cell boundary. Limit elongation at very high magnification.
float points(vec3 d, float scale, float radius, vec3 dx, vec3 dy) {
  vec3 grid = d*scale;
  ivec3 cell = ivec3(floor(grid));
  ivec2 id = cell.xy + ivec2(167,53)*cell.z;
  vec4 seed = texelFetch(noiseMap, id & ivec2(511), 0);
  vec3 delta = (fract(grid)-0.19-0.62*seed.xyz)/scale;
  float pixel = span/(distanceToEye*min(resolution.x,resolution.y));
  float area = length(cross(dx,dy));
  float major = max(length(dx),length(dy));
  float minor = area/max(major,0.000001);
  float sigma = min(radius,0.68*minor+0.21*pixel);
  float variance = max(1e-12,sigma*sigma);
  // Integrate a Gaussian over an elliptical approximation to the pixel.
  // Resolve the wide axis separately so a compressed star cannot blink.
  vec3 tangent = dx / max(1e-7,length(dx));
  vec3 bitangent = cross(d,tangent);
  vec2 q = vec2(dot(delta,tangent),dot(delta,bitangent));
  vec2 y = vec2(dot(dy,tangent),dot(dy,bitangent));
  float xx = variance + 0.16*(dot(dx,dx) + y.x*y.x);
  float yy = variance + 0.16*y.y*y.y;
  float xy = 0.16*y.x*y.y;
  float det = max(1e-24, xx*yy-xy*xy);
  float depth = dot(delta,d);
  float exponent = depth*depth/variance +
    max(0.0, (q.x*q.x*yy + q.y*q.y*xx - 2.0*q.x*q.y*xy)/det);
  float value = exp(-0.5*exponent) * variance*inversesqrt(det);
  return value * (0.02+pow(seed.w,5.0)) * smoothstep(0.055,0.28,minor/pixel)
    * (1.0-smoothstep(0.12,0.22,major*scale));
}

vec3 sky(vec3 d) {
  vec3 dx = dFdx(d), dy = dFdy(d);
  // A diffuse band of unresolved dust and a finer stellar population.
  // Project along two fixed sky axes. No longitude seam or screen noise.
  vec2 p = vec2(1.6*d.x+d.z, d.y-0.51*d.x+0.14*d.z);
  float pixel = max(length(dFdx(p)),length(dFdy(p)));
  vec2 curl = cloud(p*8.0,pixel*8.0).rg;
  vec2 q = p + 0.052*curl;
  float fog = curl.r + 0.61*cloud(q*23.0,pixel*25.0).g +
              0.43*cloud(q*61.0,pixel*72.0).b + 0.31*cloud(q*144.0,pixel*168.0).a;
  float band = exp(-abs(9.0*p.y+1.6*fog));
  float mist = band * max(0.0,0.53+fog);
  float s = 3.7*points(d,43.0,0.00083,dx,dy) + 1.4*points(d,77.0,0.00051,dx,dy);
  s += (0.55+1.2*band)*points(d,119.0,0.00032,dx,dy);
  return vec3(0.00092,0.00147,0.00265) + vec3(0.007,0.009,0.014)*mist
         + vec3(0.74,0.86,1.0)*s*(1.05+0.55*s);
}

vec3 matter(float r, vec2 axis, float along, float dr, float da) {
  float l = log(r/3.0);
  float speed = 0.29*exp(-1.5*l);
  // The angle winds up locally. Overlap two periodic clocks to limit shear.
  float a = atan(axis.y,axis.x);
  float energy = 0.0;
  float stream = 0.0;
  float flare = 0.0;
  for (int i = 0; i < 2; i++) {
    float phase = fract(clockTime/22.0 + 0.5*float(i));
    float t = (phase-0.5)*22.0;
    float angle = a + t*speed - 2.7*l + (1.0-float(i))*1.73;
    float turn = angle/TAU;
    float grain = max(dr,da) * 0.5;
    float w = da + dr*abs(2.7+1.5*t*speed);
    float q = turn*512.0;
    // Every angular scale wraps by a whole texture at the branch cut.
    vec2 eddy = cloud(vec2(cos(angle),sin(angle))*3.0 + 12.0*l, grain*18.0).rg;
    vec2 spiral = vec2(cos(angle+0.3*l),sin(angle+0.3*l));
    // Slow bends in the streamlines break up perfectly concentric rings.
    vec2 flow = cloud(spiral*1.8+vec2(2.7,-4.3)*l,2.0*w+5.0*dr).ba;
    float warp = 0.037*eddy.x + 0.021*eddy.y + 0.049*flow.x;
    float broad = cloud(spiral*8.0+vec2(1.0,0.3)*(l+warp)*34.0,w*8.0+dr*34.0).r;
    float lane = l + warp + 0.018*broad;
    float middle = cloud(spiral*21.0+vec2(0.0,lane*107.0),w*21.0+dr*107.0).g;
    lane += 0.009*middle;
    vec4 fine = cloud(vec2(q,lane*226.0),w*82.0+dr*226.0);
    float strand = cloud(vec2(q*2.0,(lane+0.006*fine.b)*526.0),w*163.0+dr*526.0).a;
    float dust = cloud(spiral*253.0+vec2(0.0,l*318.0),da*250.0+dr*330.0).g;
    vec2 point = spiral*exp(l*0.67);
    float sparks = cloud(point*87.0+warp*29.0, (dr+da)*46.0).r
          + 0.92*cloud(point*224.0+warp*118.0, (dr+da)*101.0).b
          + 0.82*cloud(point*468.0, (dr+da)*188.0).g;
    // A small number of knots follow the same shearing orbits as the gas.
    vec2 ribbon = cloud(spiral*4.8 + vec2(26.0,-58.0)*lane,5.0*w+64.0*dr).ba;
    float knot = smoothstep(0.28,0.61,ribbon.y + 0.31*middle + 0.44*flow.y);
    float f = 1.51*sparks + 1.94*eddy.y + 1.90*broad + 1.67*middle
            + 1.84*fine.r + 1.61*strand + 1.62*dust + 1.66*ribbon.x + 0.92*flow.y;
    float weight = 0.5-0.5*cos(TAU*phase);
    energy += exp2(f + 1.68*knot)*weight;
    flare += weight*knot;
    stream += weight*(warp + 0.019*broad + 0.005*middle + 0.002*fine.b);
  }
  float path = l + 0.84*stream;
  float bands = cloud(vec2(path*57.0,0.5),dr*57.0).g +
                0.8*cloud(vec2(path*198.0,4.5),dr*198.0).b +
                0.45*cloud(vec2(path*405.0,7.5),dr*405.0).r;
  float beam = 1.0/(1.0-0.83*along/sqrt(2.0*(r-1.0)));
  float power = energy*exp2(1.94*bands)*pow(beam,3.0);
  power *= 3.32*exp(-4.04*l) * (0.003+0.997*smoothstep(-0.145,0.16,path));
  float hot = smoothstep(-1.35,4.9,log2(power+0.01) + 0.72*flare - 0.58*l);
  vec3 colour = mix(vec3(1.0,0.133,0.026), vec3(1.0,0.88,0.55),hot);
  return power*colour;
}

vec3 trace(vec2 p) {
  if (dot(p,p) < 1e-12) p = vec2(0.000001,0.0);
  float rho = length(p);
  vec3 tangent = (east*p.x+north*p.y)/rho;
  float alpha = atan(rho,distanceToEye);
  float b = (lensing ? maxImpact : distanceToEye)*sin(alpha);
  float x = b < critical ? -sqrt(max(0.0,1.0-b/critical))
                        : 2.0*sqrt(max(0.0,(b-critical)/(maxImpact-critical)));
  vec2 size = vec2(textureSize(fan,0));
  float column = ((x+1.0)/3.0*(size.x-1.0)+0.5)/size.x;
  // Never interpolate a status code into a spurious escape angle.
  int left = clamp(int(floor(column*size.x-0.5)),0,int(size.x)-2);
  float e0 = texelFetch(fan,ivec2(left,0),0).r;
  float e1 = texelFetch(fan,ivec2(left+1,0),0).r;
  float exitAngle = min(e0,e1) > 0.0 ? mix(e0,e1,fract(column*size.x-0.5)) : -1.0;
  if (!lensing) exitAngle = b < 1.0 ? -1.0 : PI-alpha;
  float phi = atan(eye.y,-tangent.y);
  vec2 axis = normalize(eye.xz*cos(phi)+tangent.xz*sin(phi));
  float da = max(length(dFdx(axis)),length(dFdy(axis)));
  float alignment = dot(vec2(axis.y,-axis.x),eye.xz*sin(phi)-tangent.xz*cos(phi));
  vec3 light = vec3(0.0);
  float through = 1.0;
  for (int i = 0; i < 2; i++) {
    float y = 1.5 + (size.y-2.0)*phi/(4.0*PI);
    float u = textureLod(fan,vec2(column,y/size.y),0.0).r;
    if (!lensing) u = i==0 && (b >= 1.0 || phi < 0.5*PI-alpha) ? sin(alpha+phi)/max(0.000001,b) : 0.0;
    float r = 1.0 / max(u,0.00001);
    float dr = min(1.0, length(vec2(dFdx(u),dFdy(u)))*r);
    if (r > radii.x && r < radii.y && through > 0.001) {
      float fade = smoothstep(0.56*radii.y,radii.y,r);
      float edge = smoothstep(radii.x,radii.x+0.38,r) * (1.0-fade*fade);
      float emissivity = 1.0 - smoothstep(0.53*radii.y,1.01*radii.y,r);
      float along = alignment*min(1.0,b*u*sqrt(max(0.0,1.0-u)));
      light += through*edge*emissivity*matter(r,axis,along,dr,da);
      through *= 1.0-edge;
    }
    phi += PI;
    axis = -axis;
  }
  // Higher images collapse into a subpixel band outside the critical impact.
  float db = max(0.0001,length(vec2(dFdx(b),dFdy(b))));
  float width = max(0.005,0.52*db);
  float ring = exp(-pow(abs(b-critical-0.006)/width,2.0));
  if (lensing) light += through*vec3(1.0,0.53,0.21)*ring*(0.008/width)*(1.0+0.7*alignment);
  // Only a resolved escape contributes sky. Keep any foreground emission.
  vec3 background = sky(eye*cos(exitAngle)+tangent*sin(exitAngle));
  return light + (exitAngle > 0.0 ? through*background : vec3(0.0));
}

void main() {
  float pixel = span / min(resolution.x, resolution.y);
  vec2 p = (vUv-centre)*resolution*pixel;
  const vec2 offsets[3] = vec2[3](vec2(0.32,0.19),vec2(-0.33,0.18),vec2(0.01,-0.37));
  vec3 colour = vec3(0.0);
  for (int i = 0; i < samples; i++) {
    vec2 offset = samples == 3 ? offsets[i] : vec2(0.25,-0.25)*(float(samples-1)-2.0*float(i));
    colour += trace(p+offset*pixel);
  }
  gl_FragColor = vec4(colour/float(samples),1.0);
}
