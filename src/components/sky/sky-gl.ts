import { DAY_MINUTES, skyLinear } from "@/lib/sky";

/**
 * La bahía de Panamá, dibujada en vivo con WebGL (sin librerías).
 *
 * La ciudad se modeló y se iluminó en Blender; de ahí salen seis capas en gris (luz del cielo, sol
 * desde la derecha, sol desde la izquierda, ventanas, profundidad y nubes) apiladas en una sola
 * textura. Aquí se mezclan con el cielo, el sol, la luna y el agua de la hora que se pida.
 */

const VERTEX = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `
precision highp float;
uniform vec2 R; uniform float T,hz,AR,SH,SV,MV,N,L,CA; uniform vec2 U,SP,MP,PX; uniform vec3 C0,C1,C2,C3,SC,W,CL,CS; uniform sampler2D A;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float strip(float k,vec2 uv){vec2 q=vec2(uv.x,(k+clamp(1.-uv.y,PX.y,1.-PX.y))/6.);return texture2D(A,q).r;}
vec3 sky(float t){vec3 c=mix(C0,C1,smoothstep(0.,.17,t));c=mix(c,C2,smoothstep(.10,.44,t));return mix(c,C3,smoothstep(.38,1.,t));}
vec3 scene(vec2 p,float soft){
  float y=max(p.y,0.),t=y/(1.-hz);
  vec3 c=sky(t);
  vec2 q=vec2((p.x-SP.x)*AR,y-SP.y);float r=length(q);
  float low=1.-smoothstep(.10,.55,SP.y);
  c+=SC*SV*(exp(-r*4.2)*mix(.10,.34,low)+exp(-r*15.)*mix(.35,.55,low));
  c+=SC*SV*low*.30*exp(-abs(q.y)*13.)*exp(-abs(q.x)*1.5);
  float rs=mix(.030,.052,low);
  c=mix(c,SC*mix(2.6,1.9,low)+.25,SV*smoothstep(rs+.0025+soft,rs-.0025-soft,r));
  // estrellas
  if(N>.01){vec2 g=vec2(p.x*AR,y)*74.;vec2 id=floor(g);float h=hash(id);if(h>.925){vec2 o=fract(g)-.5-(vec2(hash(id+7.1),hash(id+3.7))-.5)*.6;float s=smoothstep(.13,0.,length(o))*(.35+.65*hash(id+1.3))*(.72+.28*sin(T*(.7+2.*h)+h*90.));c+=vec3(.82,.88,1.)*s*N*smoothstep(.12,.55,t)*1.1;}}
  // luna
  if(MV>.01){vec2 m=vec2((p.x-MP.x)*AR,y-MP.y);float d=length(m);float rm=.0265;c+=vec3(.55,.66,1.)*MV*(exp(-d*7.)*.10+exp(-d*26.)*.28);float di=smoothstep(rm+.0018+soft,rm-.0018-soft,d);if(di>0.){vec2 k=m/rm;float sh=smoothstep(-.95,.35,k.x*.55+k.y*.35+sqrt(max(0.,1.-dot(k,k)))*.75);float cr=noise(k*2.3+4.)*.6+noise(k*5.+9.)*.4;c=mix(c,vec3(.93,.93,.88)*(.62+.5*cr)*mix(.12,1.15,sh),di*MV);}}
  // nubes: dos bancos con distinta escala, iluminados hacia donde está el sol
  float sx=sign(SP.x-p.x);
  for(int i=0;i<2;i++){float f=float(i);float cu=fract(p.x*AR*mix(.30,.17,f)+T*mix(.0011,.0006,f)+f*.37+.08);float cv=(t-mix(.055,.16,f))/mix(.40,.62,f);if(cv>0.&&cv<1.){float d=strip(5.,vec2(cu,cv));if(d>.004){float e=strip(5.,vec2(fract(cu+sx*.006),min(cv+.045,1.)));float lit=clamp(.52+(d-e)*2.4,0.,1.);c=mix(c,mix(CS,CL,lit),d*CA*mix(.92,.55,f)*smoothstep(0.,.12,cv)*smoothstep(1.,.80,cv));}}}
  // ciudad
  vec2 uv=vec2(U.x+p.x*U.y,y/SH);
  if(uv.y<1.&&uv.x>0.&&uv.x<1.){
    float P=strip(4.,uv),a=clamp(P/.42,0.,1.);
    if(a>.01){
      float am=strip(0.,uv),dr=strip(1.,uv),iz=strip(2.,uv),v=strip(3.,uv);am*=am;dr*=dr;iz*=iz;
      float near=clamp((P-.60)/.34,0.,1.);
      vec3 sk=mix(C1,C2,.45)*1.05+.015;
      float glass=step(.03,v),green=(1.-smoothstep(.15,.30,am))*(1.-glass);
      vec3 al=mix(mix(vec3(1.,.95,.88),vec3(.66,.80,.95),glass),vec3(.50,.92,.42),green);
      vec3 b=al*(am*sk*W.z*1.35+(dr*W.x+iz*W.y)*SC*1.55);
      b+=glass*C0*am*.16;
      b+=al*N*am*(vec3(.015,.018,.040)+vec3(.060,.030,.012)*exp(-uv.y*2.8));
      float on=smoothstep(1.-L,1.-L+.09,v)*step(.03,v)*step(.001,L);
      vec3 wc=mix(vec3(1.,.56,.20),vec3(.66,.82,1.),step(.82,fract(v*7.31)));
      b+=wc*on*(.42+.34*N)*(.45+.55*near)*(.70+.6*fract(v*3.7));
      b=mix(mix(C0,C1,.42),b,mix(.50,1.,near));
      c=mix(c,b,a);
    }
  }
  // resplandor de la ciudad y luces de baliza
  c+=vec3(1.,.50,.20)*N*.075*exp(-t*7.)*smoothstep(.02,.35,uv.x)*smoothstep(.98,.70,uv.x);
  return c;
}
void main(){
  vec2 f=gl_FragCoord.xy/R;float y=f.y-hz;vec3 c;
  if(y>=0.)c=scene(vec2(f.x,y),0.);
  else{
    float k=-y/hz,z=1./(k+.085);
    vec2 w=vec2(f.x*AR*z*2.3,z*5.2);
    float n1=noise(w*vec2(3.,2.2)+vec2(T*.22,T*.75)),n2=noise(w*vec2(7.5,5.)-vec2(T*.30,-T*1.05));
    float n=(n1*.62+n2*.38)-.5;
    vec2 rp=vec2(f.x+n*.010*(.3+k),abs(-y*mix(1.05,1.75,k)+n*.085*(k+.10)));
    c=scene(rp,.004);
    vec3 deep=mix(C2,C3,.55)*.55+vec3(.0,.012,.018);
    c=mix(c*vec3(.84,.90,.94),deep,mix(.10,.66,smoothstep(0.,1.,k)));
    c+=mix(C1,C2,.3)*max(0.,n)*.22*(1.-k*.5);
    float gx=(f.x-SP.x)*AR,lo=1.-smoothstep(.05,.62,SP.y);
    c+=SC*SV*lo*exp(-gx*gx/(.0022+.030*k))*smoothstep(.46,.86,n1*.45+n2*.62)*1.35*(1.-k*.35);
    gx=(f.x-MP.x)*AR;c+=vec3(.62,.72,.95)*MV*exp(-gx*gx/(.0012+.012*k))*smoothstep(.50,.88,n1*.45+n2*.62)*.42*(1.-k*.4);
    c*=mix(1.,.80,smoothstep(.5,1.,k));
    c=mix(c,mix(C0,C1,.5),exp(-k*42.)*.35);
  }
  c=c/(1.+max(0.,max(c.r,max(c.g,c.b))-1.)*.55);
  c=mix(c*12.92,1.055*pow(max(c,vec3(.0)),vec3(1./2.4))-.055,step(vec3(.0031308),c));
  c+=(hash(gl_FragCoord.xy+fract(T)*17.)-.5)/255.;
  gl_FragColor=vec4(c,1.);
}`;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Parte de las ventanas encendida a cada hora (minuto, fracción). */
const LIGHTS: [number, number][] = [
  [0, 0.4], [120, 0.16], [300, 0.14], [345, 0.2], [385, 0.06], [410, 0], [1045, 0], [1085, 0.1], [1125, 0.32], [1170, 0.52], [1290, 0.58], [1440, 0.4],
];

function lights(minute: number): number {
  let i = 0;
  while (i < LIGHTS.length - 2 && minute >= LIGHTS[i + 1][0]) i += 1;
  const [a, b] = [LIGHTS[i], LIGHTS[i + 1]];
  return lerp(a[1], b[1], (minute - a[0]) / (b[0] - a[0]));
}

type Vec3 = [number, number, number];

/** Todo lo que cambia con la hora, ya listo para el shader. */
export function skyState(minuteRaw: number, aspect: number, narrow: boolean) {
  const m = ((minuteRaw % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  const [C0, C1, C2, C3] = skyLinear(m) as [Vec3, Vec3, Vec3, Vec3];
  const t = (m - 369) / (1106 - 369); // 0 = sale del mar, 1 = se pone detrás de las torres
  const up = Math.sin(Math.PI * clamp(t, -0.06, 1.06));
  const sunU = lerp(0.9, 0.5, smooth(0, 1, t));
  const sunY = up * 1.9;
  const sunOn = smooth(-0.035, 0.012, t) * (1 - smooth(0.99, 1.03, t));
  const lowness = 1 - smooth(0.05, 0.6, up);
  const SC: Vec3 = [1, lerp(0.92, 0.47, lowness), lerp(0.8, 0.16, lowness)];
  const night = clamp(1 - smooth(318, 372, m) + smooth(1118, 1185, m));
  const moonT = m > 720 ? (m - 1105) / 700 : (m + 335) / 700;
  const moonU = lerp(0.9, 0.62, clamp(moonT));
  const moonY = Math.sin(Math.PI * clamp(moonT)) * 0.62;
  const day = smooth(-0.02, 0.1, t) * (1 - smooth(0.93, 1.02, t));
  const morning = 1 - smooth(0.12, 0.62, t);
  // Encuadre: en pantallas anchas la ciudad queda a la derecha, para que las torres no pasen detrás del
  // texto; en el teléfono la vista sigue al sol.
  const span = narrow ? clamp(0.68 * aspect + 0.09, 0.3, 0.62) : clamp(0.381 * aspect + 0.02, 0.76, 0.98);
  const focus = narrow ? (night > 0.5 ? 0.57 : lerp(0.72, 0.52, smooth(0.02, 0.6, t))) : 0;
  const from = clamp(focus - span / 2, 0.005, 0.995 - span);
  const mixv = (a: Vec3, b: Vec3, k: number, g = 1): Vec3 => [0, 1, 2].map((i) => lerp(a[i], b[i], k) * g) as Vec3;
  const cloudLit = mixv(mixv(C0, [1, 1, 1], 0.55 * day), SC, 0.35 * lowness * sunOn, lerp(0.75, 1.0, day));
  const cloudShade = mixv(C1, C2, lerp(0.35, 0.12, day), lerp(0.8, 0.98, day));
  return {
    C0, C1, C2, C3, SC,
    SP: [narrow ? (sunU - from) / span : lerp(1, 0.57, smooth(0, 1, t)), sunY] as [number, number],
    MP: [narrow ? (moonU - from) / span : lerp(1, 0.66, clamp(moonT)), moonY] as [number, number],
    SV: sunOn,
    MV: night * smooth(0.02, 0.1, moonT) * (1 - smooth(0.9, 0.98, moonT)),
    N: night,
    L: lights(m),
    W: [day * morning * 1.0, day * (1 - morning) * 0.85, lerp(0.62, 1, day)] as Vec3,
    CL: cloudLit, CS: cloudShade,
    CA: lerp(0.5, 0.9, day),
    U: [from, span] as [number, number],
  };
}

export type SkyRenderer = {
  /** Dibuja un cuadro. `minute` es la hora del cielo; `seconds`, el reloj del agua y las nubes. */
  draw(minute: number, seconds: number): void;
  resize(): void;
  /** Baja (o sube) el tope de resolución; se usa si el equipo va lento */
  setMaxDpr(value: number): void;
  dispose(): void;
};

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 12));

/**
 * Prepara el dibujo sobre un lienzo. Devuelve null si el equipo no tiene WebGL.
 *
 * La primera vez, compilar el dibujo puede tardar 0.3 s en Windows. Con `KHR_parallel_shader_compile`
 * eso pasa en otro hilo y aquí solo se espera; por eso no se pregunta el resultado antes de tiempo:
 * preguntarlo trabaría la página.
 */
export async function createSky(canvas: HTMLCanvasElement, atlas: TexImageSource, options: { maxDpr?: number; preserve?: boolean } = {}): Promise<SkyRenderer | null> {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power", preserveDrawingBuffer: options.preserve ?? false });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const program = gl.createProgram()!;
  const shaders = ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const).map(([type, source]) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  if (parallel) for (let i = 0; i < 400 && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR); i += 1) await pause();
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (options.preserve) throw new Error(shaders.map((shader) => gl.getShaderInfoLog(shader)).join("\n") || (gl.getProgramInfoLog(program) ?? "shader"));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const location = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, atlas);
  for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, key, value);
  const u = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = Object.fromEntries(["R", "T", "hz", "AR", "SH", "SV", "MV", "N", "L", "CA", "U", "SP", "MP", "PX", "C0", "C1", "C2", "C3", "SC", "W", "CL", "CS"].map((n) => [n, u(n)]));
  gl.uniform1i(u("A"), 0);

  let maxDpr = options.maxDpr ?? 1.5;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
  };
  resize();

  return {
    resize,
    setMaxDpr(value) {
      maxDpr = value;
      resize();
    },
    draw(minute, seconds) {
      const { width, height } = canvas;
      const aspect = width / height;
      const narrow = aspect < 1.05;
      const s = skyState(minute, aspect, narrow);
      const horizon = narrow ? 0.2 : 0.205;
      gl.uniform2f(uniforms.R, width, height);
      gl.uniform1f(uniforms.T, seconds);
      gl.uniform1f(uniforms.hz, horizon);
      gl.uniform1f(uniforms.AR, aspect);
      // Alto de la franja de ciudad: 240 de 2048 de ancho, apenas estirada para que las torres impongan.
      gl.uniform1f(uniforms.SH, ((240 / 2048) * aspect * (narrow ? 1.12 : 1.3)) / s.U[1]);
      gl.uniform2f(uniforms.PX, 0, 1 / 240);
      gl.uniform2f(uniforms.U, s.U[0], s.U[1]);
      gl.uniform2f(uniforms.SP, s.SP[0], s.SP[1]);
      gl.uniform2f(uniforms.MP, s.MP[0], s.MP[1]);
      for (const key of ["SV", "MV", "N", "L", "CA"] as const) gl.uniform1f(uniforms[key], s[key]);
      for (const key of ["C0", "C1", "C2", "C3", "SC", "W", "CL", "CS"] as const) gl.uniform3f(uniforms[key], ...s[key]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
