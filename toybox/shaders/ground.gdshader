// Studded plates in many sizes: grass, paths, sand, the bottom of the sea, and cliffs of blocks.
// The mesh has the steps between them (view/Terrain.cs). A picture with one point to each stud says
// what color it has and where plates end; around buildings the ground is paved.
shader_type spatial;
render_mode specular_schlick_ggx, diffuse_burley;

#include "studs.gdshaderinc"

global uniform vec2 map_size;
global uniform sampler2D ground_map : filter_linear, repeat_disable; // woods, paths, rocks, distance to the shore
global uniform sampler2D built_map : filter_linear, repeat_disable;
global uniform float season;
global uniform float wind_time;
uniform sampler2D plates : source_color, filter_linear, repeat_disable;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform sampler2D waves : filter_linear_mipmap, repeat_enable; // blue: light on the bottom of the sea

const float EDGE = 12.0;  // tiles beyond the map
const float PLATE = 0.08;
const int LEFT = 1, UPPER = 2, SMOOTH = 4, CLIFF = 8, GLOW = 16;

varying vec3 world;
varying vec3 facing;

void vertex() {
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	facing = NORMAL;
}

float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}

int says(vec2 p) {
	return int(texelFetch(plates, ivec2(floor((p + EDGE) / STUD)), 0).a * 255.0 + 0.5);
}

// The color of the plates, sharp up to the last point of the picture.
vec3 dye(vec2 p, float px) {
	vec2 u = (p + EDGE) / STUD, i = floor(u - 0.5) + 0.5, f = u - i;
	f = clamp((f - 0.5) / clamp(px / STUD, 0.02, 1.0) + 0.5, 0.0, 1.0);
	return texture(plates, (i + f) / vec2(textureSize(plates, 0))).rgb;
}

// Paving around buildings: how much of it, by twos.
bool paved(vec2 p) {
	vec2 c = (floor(p / (2.0 * STUD)) + 0.5) * 2.0 * STUD;
	return texture(built_map, c / map_size).r > 0.10 + 0.17 * hash(c * 7.0 + 3.0);
}

void fragment() {
	vec3 eye = CAMERA_POSITION_WORLD;
	vec2 p = world.xz;
	vec2 dx = dFdx(p), dy = dFdy(p);
	float px = max(length(dx), length(dy)) + 0.0004;
	float off = distance(eye, world);
	vec3 col, n;
	float rough = 0.48, glow = 0.0;
	vec3 broad = texture(noise_tex, p * 0.031).rgb;

	if (facing.y > 0.5) {
		int me = says(p);
		bool stone = (me & CLIFF) != 0;
		bool pave = !stone && world.y > -0.17 && world.y < 0.01 && paved(p);
		vec2 lean = vec2(0.0);
		// Plates end at dark lines, and their edges are round.
		vec2 cell = floor(p / STUD), l = p - cell * STUD;
		int right = says(p + vec2(STUD, 0.0)), below = says(p + vec2(0.0, STUD));
		vec4 d = vec4((me & LEFT) != 0 ? l.x : 1.0, (right & LEFT) != 0 ? STUD - l.x : 1.0, (me & UPPER) != 0 ? l.y : 1.0, (below & UPPER) != 0 ? STUD - l.y : 1.0);
		if (pave) {
			vec2 two = p / (2.0 * STUD), e = (0.5 - abs(fract(two) - 0.5)) * 2.0 * STUD;
			d = vec4(e.x, e.x, e.y, e.y);
			if (fract(two.x) > 0.5) d.x = 1.0; else d.y = 1.0;
			if (fract(two.y) > 0.5) d.z = 1.0; else d.w = 1.0;
		}
		float seam = min(min(d.x, d.y), min(d.z, d.w));
		float line = (1.0 - smoothstep(0.004, 0.009 + px, seam)) / (1.0 + px * 45.0);
		vec4 round_ = (1.0 - smoothstep(vec4(0.004), vec4(0.018), d)) * (1.0 - smoothstep(0.004, 0.012, px));
		lean = vec2(round_.y - round_.x, round_.w - round_.z) * 0.5;

		col = dye(p, px);
		if (pave) {
			vec2 c = floor(p / (2.0 * STUD));
			float k = hash(c + 11.0);
			vec3 a = vec3(0.36, 0.37, 0.36), b = vec3(0.27, 0.28, 0.28);
			if (season > 1.5) { a = vec3(0.13, 0.12, 0.13); b = vec3(0.085, 0.08, 0.09); }
			else if (season > 0.5) { a = vec3(0.42, 0.46, 0.52); b = vec3(0.32, 0.36, 0.42); }
			col = mix(a, b, k * k);
			rough = 0.45;
		}
		float seen = studs_seen(px);
		if (seen > 0.0) {
			vec2 over = (eye.xz - p) * (STUD_H / (eye.y - world.y));
			Studs s = studs_on(p, over, px);
			bool bare = pave ? hash(floor(p / (2.0 * STUD)) + 5.0) < 0.62 : (says(s.middle) & SMOOTH) != 0;
			if (bare) {
				s.there = 0.0;
				s.lean = vec2(0.0);
				s.lit = mix(1.0, s.lit, 0.0);
			}
			// Further away they step back, so that whoever walks there stands out.
			float calm = seen * mix(1.0, 0.72, smoothstep(12.0, 34.0, off));
			vec3 own = pave ? col : dye(s.middle, 0.001);
			vec3 with_ = mix(col * mix(1.0, s.lit, 0.62), own * mix(0.86, 1.05, s.top), s.there);
			col = mix(col, with_, calm);
			lean = mix(lean, s.lean, s.there) * calm;
			line *= 1.0 - s.there;
		}
		col *= 1.0 - 0.52 * line;
		n = normalize(vec3(lean.x, 1.0, lean.y));

		if ((me & GLOW) != 0 && !pave) {
			// Clear orange plastic with something hot beneath.
			float beat = 0.75 + 0.25 * sin(wind_time * 1.3 + broad.r * 20.0 + hash(cell) * 2.0);
			glow = beat;
			rough = 0.15;
		}
		if (world.y < -0.2) {
			// Light dances on the bottom of the sea.
			float t = wind_time * 0.02;
			vec2 sway = (texture(waves, p * 0.05 + t * 0.4).rg - 0.5) * 0.10;
			float light = min(texture(waves, p * 0.115 + sway + vec2(t, t * 0.6)).b, texture(waves, p.yx * 0.10 - sway - vec2(t * 0.7, -t)).b);
			col *= 0.85 + light * 1.8;
		}
		// Wide patches of light and shade, so that it is not all one green.
		col *= 0.90 + 0.20 * broad.g;
	} else {
		// The cut side: plates one upon the other, or blocks.
		vec2 in_ = p - facing.xz * 0.05;
		int me = says(in_);
		bool stone = (me & CLIFF) != 0;
		float u = abs(facing.x) > 0.5 ? p.y : p.x;
		float high = stone ? 0.24 : PLATE, wide = stone ? 0.4 : 0.8;
		float row = floor(world.y / high + 0.001), shift = mod(row, 2.0) * wide * 0.5 + (stone ? 0.0 : hash(vec2(row, 3.0)) * 0.6);
		float brick = floor((u + shift) / wide);
		float dv = world.y - row * high, du = (u + shift) - brick * wide;
		vec2 dd = min(vec2(du, dv), vec2(wide - du, high - dv));
		float pw = max(px, max(abs(dFdx(world.y)), abs(dFdy(world.y))));
		float line = (1.0 - smoothstep(0.004, 0.009 + pw, min(dd.x, dd.y))) / (1.0 + pw * 30.0);
		vec2 bend = (1.0 - smoothstep(vec2(0.004), vec2(0.020), dd)) * (1.0 - smoothstep(0.006, 0.018, pw)) * 0.6 * sign(vec2(du - wide * 0.5, dv - high * 0.5));
		float k = hash(vec2(brick * 3.0 + (abs(facing.x) > 0.5 ? 91.0 : 0.0), row * 5.0) + floor(dot(p, abs(facing.xz)) * 5.0 + 0.5));
		if (stone) {
			col = season > 1.5 ? mix(vec3(0.045, 0.042, 0.050), vec3(0.105, 0.098, 0.108), k) : season > 0.5 ? mix(vec3(0.18, 0.22, 0.27), vec3(0.34, 0.39, 0.45), k) : mix(vec3(0.19, 0.20, 0.205), vec3(0.37, 0.375, 0.36), k);
			if (k > 0.93 && season < 0.5) col = vec3(0.34, 0.29, 0.20);
		} else {
			col = dye(in_, 0.001) * (0.72 + 0.2 * k);
			// Earth shows below the turf.
			if (world.y > 0.0 && row * high < world.y - 0.001 && k < 0.75) col = mix(col, season > 1.5 ? vec3(0.10, 0.045, 0.030) : vec3(0.27, 0.17, 0.085), 0.65);
		}
		col *= 1.0 - 0.55 * line;
		vec3 along = abs(facing.x) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
		n = normalize(facing + along * bend.x + vec3(0.0, bend.y, 0.0));
		if ((me & GLOW) != 0) glow = 0.6;
	}
	ALBEDO = col;
	if (glow > 0.0) {
		ALBEDO = col * 0.5;
		EMISSION = col * vec3(1.0, 0.75, 0.6) * glow * 1.6;
	}
	ROUGHNESS = rough + 0.12 * (texture(noise_tex, p * 0.27).b - 0.5) + 0.25 * smoothstep(0.015, 0.06, px);
	SPECULAR = 0.30;
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
}
