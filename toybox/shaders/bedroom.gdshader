// The bedroom floor. The mesh is the floorboards and the bottom of the pool; foam mats, felt and
// rugs lie 0.1 higher and are drawn by looking along the ray of sight: it meets their upper side,
// or their cut side, or passes them by and comes down on the boards.
shader_type spatial;
render_mode specular_schlick_ggx;

global uniform vec2 map_size;
global uniform sampler2D ground_map : filter_linear, repeat_disable; // woods, bare floor, rocks, distance to the shore
global uniform sampler2D built_map : filter_linear, repeat_disable;
global uniform float season; // 0 a sunny morning, 1 winter, 2 evening
global uniform float wind_time;
uniform sampler2D tiles : filter_nearest, repeat_disable; // of a tile: whether a mat lies there, its color, what is cut into it, and in which color
uniform sampler2D foam_tex : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D felt_tex : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D boards_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D inlays_tex : filter_linear_mipmap, repeat_disable;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform sampler2D waves : filter_linear_mipmap, repeat_enable; // blue: light on the bottom of a pool
uniform vec4 rugs[6]; // middle, radius, look

const float THICK = 0.1;
const float MAT = 6.0;
const float REACH = 0.24; // how far a tooth of a mat sticks out
const vec2 SUN = vec2(20.0, 13.0) / 31.0; // how far a shadow falls for each unit of height

const vec3 FOAM[12] = vec3[](
	vec3(0.93, 0.74, 0.33), vec3(0.50, 0.70, 0.40), vec3(0.90, 0.54, 0.46), vec3(0.40, 0.65, 0.78),
	vec3(0.80, 0.88, 0.94), vec3(0.62, 0.77, 0.88), vec3(0.93, 0.93, 0.93), vec3(0.74, 0.74, 0.88),
	vec3(0.80, 0.62, 0.40), vec3(0.68, 0.42, 0.30), vec3(0.87, 0.75, 0.54), vec3(0.56, 0.52, 0.34));
const vec3 FELT[6] = vec3[](vec3(0.20, 0.42, 0.27), vec3(0.47, 0.55, 0.63), vec3(0.36, 0.52, 0.60), vec3(0.52, 0.60, 0.70), vec3(0.37, 0.25, 0.18), vec3(0.36, 0.33, 0.34));
const vec3 RUG[9] = vec3[](vec3(0.97, 0.93, 0.84), vec3(0.95, 0.70, 0.68), vec3(0.55, 0.78, 0.80), vec3(0.97, 0.93, 0.84), vec3(0.96, 0.80, 0.45), vec3(0.62, 0.80, 0.60), vec3(0.97, 0.95, 0.90), vec3(0.72, 0.66, 0.86), vec3(0.60, 0.78, 0.90));

varying vec3 world;

void vertex() {
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

vec3 lin(vec3 c) {
	return c * c * (c * 0.305306 + 0.682171) + c * 0.012523;
}

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

// How far it is to the cut between two pieces, less than 0 on the one whose tooth sticks out,
// and which way that grows. `d` runs over the cut, `u` along it, 0 being amid the tile.
vec3 knob(float d, float u) {
	float side = (abs(u) - 0.165 - 0.22 * d) * 0.976, tip = d - REACH;
	float tooth = max(tip, side);
	if (d <= tooth) return vec3(d, 1.0, 0.0);
	return side > tip ? vec3(side, -0.215, sign(u) * 0.976) : vec3(tip, 1.0, 0.0);
}

vec4 tile(ivec2 at) {
	return any(lessThan(at, ivec2(0))) || any(greaterThanEqual(at, ivec2(map_size))) ? vec4(0.0) : texelFetch(tiles, at, 0);
}

struct Piece {
	float cover; // whether there is a mat, soft at its edge
	float bare;  // how far it is to the nearest edge between mat and floor
	float seam;  // and to the nearest cut between two colors
	vec2 out_bare, out_seam; // which way these lie
	vec4 t;
};

Piece piece_at(vec2 p, float px) {
	vec2 n = floor(p + 0.5), d = p - n, base = floor(p), f = p - base - 0.5;
	float sx = mod(n.x + base.y, 2.0) < 0.5 ? -1.0 : 1.0, sy = mod(n.y + base.x, 2.0) < 0.5 ? 1.0 : -1.0;
	vec3 a = knob(d.x * sx, f.y), b = knob(d.y * sy, f.x);
	bool left = (a.x < 0.0) == (sx > 0.0), upper = (b.x < 0.0) == (sy > 0.0);
	ivec2 line = ivec2(n), cell = line - ivec2(left ? 1 : 0, upper ? 1 : 0);
	vec4 t = tile(cell), tx = tile(ivec2(left ? line.x : line.x - 1, cell.y)), ty = tile(ivec2(cell.x, upper ? line.y : line.y - 1));
	vec2 wx = vec2(a.y * sx, a.z) * (a.x < 0.0 ? 1.0 : -1.0), wy = vec2(b.z, b.y * sy) * (b.x < 0.0 ? 1.0 : -1.0);
	Piece s;
	s.bare = 9.0;
	s.seam = 9.0;
	s.out_bare = vec2(0.0);
	s.out_seam = vec2(0.0);
	s.t = t;
	float da = abs(a.x), db = abs(b.x);
	bool here = t.r > 0.5;
	vec4 other = t;
	if ((tx.r > 0.5) != here) { s.bare = da; s.out_bare = wx; other = tx; }
	else if (tx.g != t.g) { s.seam = da; s.out_seam = wx; }
	if ((ty.r > 0.5) != here) { if (db < s.bare) { s.bare = db; s.out_bare = wy; other = ty; } }
	else if (ty.g != t.g && db < s.seam) { s.seam = db; s.out_seam = wy; }
	float soft = clamp(s.bare / px, 0.0, 0.5);
	s.cover = here ? 0.5 + soft : 0.5 - soft;
	if (!here) s.t = other;
	return s;
}

vec3 foam_color(float which) {
	return lin(FOAM[int(which * 255.0 + 0.5) + int(season + 0.5) * 4]);
}

void fragment() {
	vec3 eye = CAMERA_POSITION_WORLD;
	vec2 dx = dFdx(world.xz), dy = dFdy(world.xz);
	float px = max(length(dx), length(dy)) + 0.0005;
	vec2 p = world.xz;
	// Where the ray of sight passes the height of the mats.
	vec2 top = p + (eye.xz - world.xz) * (-world.y / (eye.y - world.y));
	vec4 g = texture(ground_map, p / map_size), gt = texture(ground_map, top / map_size);
	vec2 off = max(max(-top, top - map_size), vec2(0.0));
	bool inside = off.x + off.y <= 0.0;
	float shore = inside ? (g.a - 0.5) * 8.0 : 4.0;
	vec3 big = texture(noise_tex, top * 0.021).rgb;
	vec3 mid = texture(noise_tex, top * 0.093 + 0.37).rgb;
	vec3 fine = texture(noise_tex, top * 0.61).rgb;

	vec3 col;
	vec3 n = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz);
	vec2 s = vec2(0.0); // how the surface slopes
	float rough = 0.4, spec = 0.5;

	Piece m;
	m.cover = 0.0;
	if (any(lessThan(off, vec2(REACH + 0.1)))) if (off.x < REACH + 0.1 && off.y < REACH + 0.1) m = piece_at(top, px * 1.4);
	if (inside && (gt.a - 0.5) * 8.0 < 0.04) m.cover = 0.0;

	if (shore < 0.1) {
		// The bottom of the pool: vinyl with rings and fish printed on it, and light that dances there.
		float deep = smoothstep(0.1, -2.2, shore);
		col = mix(vec3(0.42, 0.80, 0.90), vec3(0.16, 0.55, 0.80), deep);
		if (season > 1.5) col = mix(vec3(0.62, 0.72, 0.28), vec3(0.30, 0.45, 0.14), deep);
		else if (season > 0.5) col = mix(vec3(0.66, 0.84, 0.93), vec3(0.32, 0.58, 0.80), deep);
		col = lin(col);
		vec2 q = p / 5.0;
		vec2 c = floor(q), l = fract(q) - 0.5 - (vec2(hash(c), hash(c + 7.0)) - 0.5) * 0.35;
		float ring = length(l) * 5.0, r = 0.5 + 0.7 * hash(c + 3.0);
		float print = smoothstep(0.09, 0.05, abs(ring - r)) + smoothstep(0.07, 0.03, abs(ring - r * 0.55));
		col = mix(col, lin(vec3(0.95, 0.97, 1.0)), clamp(print, 0.0, 1.0) * 0.45 * smoothstep(-0.3, -0.8, shore));
		float t = wind_time * 0.02;
		vec2 sway = (texture(waves, p * 0.05 + t * 0.4).rg - 0.5) * 0.10;
		float light = min(texture(waves, p * 0.115 + sway + vec2(t, t * 0.6)).b, texture(waves, p.yx * 0.10 - sway - vec2(t * 0.7, -t)).b);
		col *= 0.80 + light * 2.6 * smoothstep(0.0, -0.5, shore);
		rough = 0.5;
	} else if (m.cover < 0.999) {
		// Floorboards, each cut from another part of the same oak.
		float row = floor(p.y / 1.5), along = p.x + hash(vec2(row, 3.0)) * 23.0, len = 13.0;
		float n_board = floor(along / len), id = hash(vec2(row, n_board));
		vec2 uv = vec2(p.x * 0.125 + id * 7.3, p.y * 0.125 + id * 3.1), fl = id > 0.5 ? vec2(1.0) : vec2(1.0, -1.0);
		vec4 oak = textureGrad(boards_tex, uv * fl, dx * 0.125 * fl, dy * 0.125 * fl);
		col = oak.rgb * mix(0.62, 0.92, fract(id * 17.0)) * mix(vec3(1.0), vec3(1.05, 0.96, 0.86), fract(id * 31.0));
		if (season > 1.5) col *= vec3(0.70, 0.52, 0.42);
		else if (season > 0.5) col = mix(col, vec3(dot(col, vec3(0.3, 0.6, 0.1))) * vec3(1.08, 1.10, 1.14), 0.55);
		float gz = min(fract(p.y / 1.5), 1.0 - fract(p.y / 1.5)) * 1.5, gx = min(fract(along / len), 1.0 - fract(along / len)) * len;
		float gap = min(gz, gx);
		float groove = 1.0 - smoothstep(0.012, 0.03 + px, gap);
		col *= 1.0 - 0.72 * groove / (1.0 + px * 10.0);
		vec2 way = gz < gx ? vec2(0.0, fract(p.y / 1.5) < 0.5 ? -1.0 : 1.0) : vec2(fract(along / len) < 0.5 ? -1.0 : 1.0, 0.0);
		s = way * 0.35 * (1.0 - smoothstep(0.02, 0.07, gap)) + (fine.rg - 0.5) * 0.025;
		rough = 0.30 + 0.16 * oak.a + 0.12 * mid.g;
		if (inside || off.x < 1.0 && off.y < 1.0) {
			// The cut side of a mat that stands before the floor, and the shadow it throws.
			Piece side = piece_at(p, px * 1.4);
			Piece shade = piece_at(p - SUN * THICK, 0.05);
			float near = side.cover > 0.5 ? 0.0 : side.bare;
			col *= mix(1.0, 0.50, shade.cover) * mix(0.62, 1.0, smoothstep(0.0, 0.22, near));
			col = mix(col, foam_color(side.t.g) * 0.55, side.cover);
			rough = mix(rough, 0.85, side.cover);
			// Crumbs and dust gather along the edge.
			col = mix(col, vec3(0.55, 0.36, 0.17), smoothstep(0.80, 0.86, texture(noise_tex, p * 1.7).b) * smoothstep(0.5, 0.0, near) * 0.8 * (1.0 - side.cover));
		}
	}

	if (m.cover > 0.001 && shore >= 0.1) {
		vec3 c = foam_color(m.t.g);
		vec4 e = textureGrad(foam_tex, top * 0.5, dx * 0.5, dy * 0.5);
		vec2 ms = (e.rg - 0.5) * 0.55;
		float seam = min(m.seam, m.bare), cut = 1.0;
		// A star, a duck or a number cut into the middle of the mat and filled with another color.
		if (m.t.b > 0.0) {
			vec2 l = (fract(top / MAT) - 0.5) * MAT / 3.6;
			if (max(abs(l.x), abs(l.y)) < 1.0) {
				float k = m.t.b * 255.0 - 0.5;
				vec2 at = (vec2(mod(floor(k), 4.0), floor(floor(k) / 4.0)) + 0.5 + l * 0.49) / 4.0;
				float d = (textureGrad(inlays_tex, at, dx / 14.4, dy / 14.4).r - 0.5) * 1.12;
				c = mix(c, mix(c * 0.92, foam_color(m.t.a), 0.45), smoothstep(-px, px, d));
				cut = abs(d);
			}
		}
		c *= 0.95 + 0.10 * big.g + 0.05 * (fine.g - 0.5);
		c *= mix(0.80, 1.04, e.b);
		// Edges are pressed down a little; what lies between two mats is dark.
		vec2 way = m.bare < m.seam ? m.out_bare : m.out_seam;
		ms += way * 1.1 * (1.0 - smoothstep(0.0, 0.07, seam));
		float gap = min(seam, cut);
		c *= 1.0 - 0.60 * (1.0 - smoothstep(0.010, 0.026 + px, min(m.seam, cut))) / (1.0 + px * 8.0);
		c *= 1.0 - 0.14 * exp(-gap * 14.0);
		// The pieces of one color are cut as well, but one hardly sees it.
		s = mix(s, ms, m.cover);
		col = mix(col, c, m.cover);
		rough = mix(rough, e.a * 0.85, m.cover);
		spec = mix(spec, 0.35, m.cover);
	}

	if (inside && shore >= 0.1) {
		float land = smoothstep(0.2, 0.5, shore);
		// Rugs: rings of color in long wool.
		for (int i = 0; i < 6; i++) {
			vec2 o = top - rugs[i].xy;
			float d = rugs[i].z - length(o);
			if (d < -0.3 || rugs[i].z <= 0.0) continue;
			vec4 w = textureGrad(felt_tex, top * 0.30, dx * 0.30, dy * 0.30);
			d += (w.b - 0.5) * 0.35 + (fine.g - 0.5) * 0.16;
			col *= 1.0 - 0.35 * smoothstep(-0.28, 0.0, d);
			float on = smoothstep(0.0, 0.03 + px, d);
			float ring = d < 0.45 ? 0.0 : mod(floor((d - 0.45) / 0.62), 3.0);
			vec3 c = lin(RUG[int(ring) + int(rugs[i].w) * 3]);
			if (season > 1.5) c *= vec3(0.86, 0.62, 0.44);
			col = mix(col, c * mix(0.52, 1.08, w.b), on);
			s = mix(s, (w.rg - 0.5) * 1.5, on);
			rough = mix(rough, 0.95, on);
			spec = mix(spec, 0.12, on);
		}
		// Felt lies under the woods, green, and under the rocks, grey.
		for (int i = 0; i < 2; i++) {
			float f = (i == 0 ? gt.r : gt.b) + (mid.g - 0.5) * 0.22 + (fine.g - 0.5) * 0.05;
			if (f < 0.2) continue;
			vec4 w = textureGrad(felt_tex, top * 0.55, dx * 0.55, dy * 0.55);
			col *= 1.0 - 0.38 * smoothstep(0.22, 0.42, f) * land;
			float on = smoothstep(0.42, 0.43 + px * 0.6, f) * land;
			vec3 c = lin(FELT[i + int(season + 0.5) * 2]) * mix(0.66, 1.25, w.b) * (0.92 + 0.16 * mid.r);
			c *= 1.0 + 0.35 * smoothstep(0.47, 0.43, f);
			col = mix(col, c, on);
			s = mix(s, (w.rg - 0.5) * 0.7, on);
			rough = mix(rough, 0.95, on);
			spec = mix(spec, 0.12, on);
		}
		if (season > 0.5) {
			// In winter somebody has laid out cotton wool for snow; in the evening there is sand from the sandpit.
			bool snow = season < 1.5;
			vec2 q = top * 0.093 + 0.37;
			float f = big.g * 0.55 + mid.r * 0.45 + (mid.g - 0.5) * 0.25 + (snow ? 0.10 * gt.r : 0.16 * gt.g);
			float edge = snow ? 0.60 : 0.63;
			if (f > edge - 0.08) {
				float right = texture(noise_tex, q + vec2(0.012, 0.0)).r, low = texture(noise_tex, q + vec2(0.0, 0.012)).r;
				vec4 w = textureGrad(felt_tex, top * 0.22, dx * 0.22, dy * 0.22);
				f += (w.b - 0.5) * (snow ? 0.05 : 0.02) + (fine.g - 0.5) * 0.05;
				float on = smoothstep(edge, edge + (snow ? 0.02 : 0.05), f) * land;
				col *= 1.0 - (snow ? 0.18 : 0.10) * smoothstep(edge - 0.06, edge, f) * land;
				float ripple = sin((top.x * 0.6 + top.y) * 13.0 + mid.r * 9.0);
				vec3 c = snow ? vec3(0.80, 0.86, 0.94) * mix(0.82, 1.08, w.b) : vec3(0.66, 0.44, 0.22) * (0.94 + 0.05 * ripple + 0.16 * (fine.b - 0.5));
				col = mix(col, c, on);
				s = mix(s, vec2(mid.r - right, mid.r - low) * (snow ? 5.0 : 2.0) + (w.rg - 0.5) * (snow ? 0.6 : 0.1) + (snow ? vec2(0.0) : vec2(0.6, 1.0) * 0.10 * cos((top.x * 0.6 + top.y) * 13.0 + mid.r * 9.0)), on);
				rough = mix(rough, 0.95, on);
				spec = mix(spec, 0.15, on);
			}
		}
		// A soft shade around whatever is built.
		col *= 1.0 - 0.28 * smoothstep(0.0, 0.9, texture(built_map, top / map_size).r);
	}

	ALBEDO = col;
	ROUGHNESS = rough;
	SPECULAR = spec;
	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(n + vec3(s.x, 0.0, s.y)), 0.0)).xyz);
}
