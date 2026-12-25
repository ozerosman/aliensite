// OPTİK TEZGÂHI, görünüm (v0.29.0): parlayan ışın malzemesi, pirinç, cam, zemin. Dil: Osman'ın 25 Aralık videolarındaki
// optik kovuk düzeneği (pirinç gövde, camın aydınlık kenarı, akan ışık).
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { THREE } from '../sahne3b';

/** Cepheler arası optik yol (cm) ve gösterim hızı (cm/s; gerçeği 2,998·10¹⁰) */
export const ARALIK = 5, HIZ = 15;

/** Işın: ortası keskin, çevresi yumuşak parlayan kalın çizgi. uT optik yolundan ötesi henüz çizilmez (ışık oraya varmadı);
 *  her ARALIK'ta bir dalga cephesi parlak geçer. Her örnek `instanceS` (s0, s1) taşır. */
export function isinMalzemesi(kalinlik: number, guc = 1): LineMaterial {
  const m = new LineMaterial({ vertexColors: true, linewidth: kalinlik, transparent: true, depthWrite: false });
  m.uniforms.uT = { value: 0 }; m.uniforms.uP = { value: ARALIK }; m.uniforms.uGuc = { value: guc };
  m.vertexShader = m.vertexShader.replace('attribute vec3 instanceColorStart;', 'attribute vec2 instanceS;\n varying float vS;\n attribute vec3 instanceColorStart;').replace('void main() {', 'void main() {\n vS = ( position.y < 0.5 ) ? instanceS.x : instanceS.y;');
  m.fragmentShader = m.fragmentShader.replace('void main() {', 'varying float vS;\n uniform float uT;\n uniform float uP;\n uniform float uGuc;\n void main() {').replace('gl_FragColor = vec4( diffuseColor.rgb, alpha );', `
    if ( abs( vUv.y ) > 1.0 ) discard;
    float gec = uT - vS; if ( gec < 0.0 ) discard;
    float g = vUv.x * vUv.x, oz = exp( - g * 90.0 ), hale = ( exp( - g * 5.0 ) - 0.0067 ) * 0.2;
    float ph = mod( gec, uP ); ph = min( ph, uP - ph ); float cephe = exp( - ph * ph * 7.0 );
    vec3 renk = diffuseColor.rgb * ( oz * ( 0.62 + 0.7 * cephe ) + hale * ( 0.7 + 1.1 * cephe ) );
    renk += vec3( dot( diffuseColor.rgb, vec3( 0.33 ) ) ) * oz * ( 0.12 + 0.5 * cephe );
    gl_FragColor = vec4( renk * uGuc, 1.0 );`);
  return m;
}
/** Tek renkte en parlak kazanır (üst üste binince renk kaymaz); beyazda renkler toplanır, ama 1'i aşmaz. */
export function karisim(m: THREE.Material, beyaz: boolean) { m.blending = THREE.CustomBlending; m.blendEquation = beyaz ? THREE.AddEquation : THREE.MaxEquation; m.blendSrc = THREE.OneFactor; m.blendDst = beyaz ? THREE.OneMinusSrcColorFactor : THREE.OneFactor; m.needsUpdate = true; }

export function odaIsigi(r: THREE.WebGLRenderer, s: THREE.Scene): () => void { const p = new THREE.PMREMGenerator(r), oda = new RoomEnvironment(), t = p.fromScene(oda, 0.04); s.environment = t.texture; s.environmentIntensity = 0.75; p.dispose(); return () => t.dispose(); }

export const pirinc = (koyu = false) => new THREE.MeshStandardMaterial({ color: koyu ? '#8a5a1e' : '#d79a3c', metalness: 1, roughness: koyu ? 0.42 : 0.26 });
export const celik = () => new THREE.MeshStandardMaterial({ color: '#2b3244', metalness: 0.9, roughness: 0.38 });
export const ayna = () => new THREE.MeshStandardMaterial({ color: '#eef3ff', metalness: 1, roughness: 0.04, side: THREE.DoubleSide });
export const cam = (renk = '#9fd0ff', op = 0.13) => new THREE.MeshStandardMaterial({ color: renk, metalness: 0, roughness: 0.03, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false });
/** Camın kenarı: bakışa yatık yüzey daha çok yansıtır (Fresnel); kenarın parlak görünmesi bundan. */
export const camKenari = (renk = '#a8dcff', guc = 0.85) => new THREE.ShaderMaterial({ uniforms: { r: { value: new THREE.Color(renk) }, k: { value: guc } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor,
  vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'varying vec3 n; varying vec3 v; uniform vec3 r; uniform float k; void main(){ float c = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(r * k * (pow(c, 3.5) + .035), 1.); }' });

/** Sahnenin arkası: düzeneğin ardında hafif aydınlık, kenarlara doğru koyu */
export function arka(): THREE.CanvasTexture { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#04060c'; x.fillRect(0, 0, 512, 256); const g = x.createRadialGradient(256, 120, 10, 256, 130, 300); g.addColorStop(0, '#101a30'); g.addColorStop(0.55, '#080e1c'); g.addColorStop(1, '#04060c'); x.fillStyle = g; x.fillRect(0, 0, 512, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
/** Yumuşak ışık lekesi: camın yüzeyinde ve odakta saçılan ışık */
export function leke(): THREE.CanvasTexture { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,0.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
/** Koyu eloksal tabla: ortası biraz aydınlık */
export function tabla(): THREE.CanvasTexture { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d')!, g = x.createRadialGradient(256, 128, 10, 256, 128, 270); g.addColorStop(0, '#111b33'); g.addColorStop(0.6, '#0a1122'); g.addColorStop(1, '#060a14'); x.fillStyle = g; x.fillRect(0, 0, 512, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
