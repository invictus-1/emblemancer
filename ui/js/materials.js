// The same gradient and facets drive both renderers. Coordinates use a 100-unit square.
const cracks = 'M0 25L19 35L31 28L40 42L60 38L70 19L100 8M31 28L25 0M40 42L35 60L51 74L43 100M35 60L18 58L0 76M60 38L76 62L100 50M76 62L70 84L82 100M51 74L70 84M70 19L58 0';
const facets = 'M0 0L31 28L0 53ZM31 28L70 19L40 42ZM40 42L76 62L35 60ZM51 74L70 84L43 100ZM70 19L100 50L100 8ZM18 58L35 60L0 100Z';
const gleam = 'M0 50L100 8V11L0 53ZM0 55L100 13V14L0 56ZM0 85L100 43V53L0 95Z';
export const finishes = {
  lava: ['Molten lava', ['#270b17','#993022','#380d11','#170d18','#702421'], [[cracks,'#f22d09',4],[cracks,'#ffac16',2],[cracks,'#fff598',.65]]],
  ice: ['Cracked ice', ['#2566ad','#ddffff','#56bfee','#06346f','#b9faff'], [[facets,'#f1ffff',0,.34],[cracks,'#134587',1.3,.6],[cracks,'#ffffff',.7]]],
  gold: ['Polished gold', ['#743613','#ffbe29','#fffdd2','#efae22','#763210','#ffdd5c','#fff4a3','#a65710'], [[gleam,'#fffbc2',0,.36]]],
  holo: ['Holographic metal', ['#244eb2','#8affe9','#f8fcff','#ffadf3','#7362cd','#4bdbff','#ffeabc','#bd5ff9'], [[gleam,'#ffffff',0,.44],[facets,'#ccffff',0,.18]]],
  gem: ['Glowing crystal', ['#28114a','#b758ff','#fffaff','#6dfdff','#4134cd','#270748'], [[facets,'#edcbff',0,.54],[cracks,'#ffffff',.4,.68],[gleam,'#c6feff',0,.24]]]
};
const paths = new Map();
function surface(f) {
  const [, colors, layers] = finishes[f.material] || finishes.gold;
  return [colors.map((c,i) => [i/(colors.length-1), i === 1 ? f.a : c]), layers];
}
const textures = new Map();
function texture(f) {
  const key = f.material + f.a;
  if (textures.has(key)) return textures.get(key);
  const [stops, layers] = surface(f), c = new OffscreenCanvas(512,512), x = c.getContext('2d');
  x.scale(5.12,5.12);
  const grad = x.createLinearGradient(15,0,85,100);
  for (const stop of stops) grad.addColorStop(...stop);
  x.fillStyle = grad; x.fillRect(0,0,100,100);
  for (const [d,color,width,alpha=1] of layers) {
    if (!paths.has(d)) paths.set(d,new Path2D(d));
    x.globalAlpha = alpha; x.strokeStyle = x.fillStyle = color;
    x.lineWidth = width || 1; x.lineJoin = 'round';
    if (width) x.stroke(paths.get(d)); else x.fill(paths.get(d));
  }
  if (textures.size >= 10) textures.delete(textures.keys().next().value);
  textures.set(key,c);
  return c;
}
export function materialPaint(ctx, f, b) {
  const p = ctx.createPattern(texture(f),'no-repeat');
  p.setTransform(new DOMMatrix().translate(b.x0-.2,b.y0-.2).scale((b.x1-b.x0+.4)/512,(b.y1-b.y0+.4)/512));
  return p;
}
export function materialSVG(f, i) {
  const [stops, layers] = surface(f);
  const gradient = stops.map(([u,c]) => '<stop offset="'+u+'" stop-color="'+c+'"/>').join('');
  const detail = layers.map(([d,c,w,a=1]) => '<path d="'+d+'" opacity="'+a+'" '+(w ? 'fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round"' : 'fill="'+c+'"')+'/>').join('');
  return '<linearGradient id="metal'+i+'" x1="15%" y1="0%" x2="85%" y2="100%">'+gradient+'</linearGradient>'+
    '<pattern id="f'+i+'" width="1" height="1" viewBox="0 0 100 100" preserveAspectRatio="none"><rect width="100" height="100" fill="url(#metal'+i+')"/>'+detail+'</pattern>';
}
