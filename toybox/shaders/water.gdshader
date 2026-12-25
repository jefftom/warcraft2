// Water of clear blue plastic: thousands of studs that rise and fall with the waves, clearer and
// lighter by the shore, where white ones are the surf.
shader_type spatial;
render_mode depth_draw_never, specular_schlick_ggx;

#include "studs.gdshaderinc"

global uniform vec2 map_size;
global uniform float wind_time;
global uniform float season;
global uniform sampler2D ground_map : filter_linear, repeat_disable;
uniform sampler2D waves : filter_linear_mipmap, repeat_enable; // slope, light on the bottom, height
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform sampler2D screen : hint_screen_texture, filter_linear, repeat_disable;
uniform sampler2D depth_tex : hint_depth_texture, filter_nearest, repeat_disable;

varying vec3 world;

void vertex() {
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}

float behind(vec2 uv, mat4 inv_p) {
	float d = texture(depth_tex, uv).r;
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	vec4 v = inv_p * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
#else
	vec4 v = inv_p * vec4(uv * 2.0 - 1.0, d, 1.0);
#endif
	return -v.z / v.w;
}

// How high the water stands, from about -1 to 1, and which way it slopes.
vec3 swell(vec2 p, float t) {
	vec2 a = vec2(0.9, 0.5), b = vec2(-0.4, 1.1), c = vec2(1.7, -0.9);
	float x = dot(p, a) - t * 1.1, y = dot(p, b) - t * 0.9, z = dot(p, c) - t * 1.6;
	float lump = texture(noise_tex, p * 0.05 + t * 0.004).g * 2.0;
	return vec3(a * cos(x + lump) * 0.45 + b * cos(y) * 0.35 + c * cos(z + lump) * 0.2, sin(x + lump) * 0.45 + sin(y) * 0.35 + sin(z + lump) * 0.2);
}

void fragment() {
	vec2 p = world.xz;
	float t = wind_time;
	vec3 eye = CAMERA_POSITION_WORLD;
	float px = max(length(dFdx(p)), length(dFdy(p))) + 0.0004;
	float shore = (texture(ground_map, p / map_size).a - 0.5) * -8.0; // out from the land

	Studs s = studs_on(p, (eye.xz - p) * (STUD_H / (eye.y - world.y)), px);
	float seen = studs_seen(px);
	vec2 c = mix(p, s.middle, seen);
	vec3 w = swell(c, t);
	float number = hash(floor(s.middle / STUD) + 17.0);
	vec2 ripple = (texture(waves, p * 0.09 + vec2(0.010, 0.007) * t).rg + texture(waves, p.yx * 0.21 - vec2(0.011, -0.014) * t).rg - 1.0) * 0.5;
	// Each stud is turned with the wave under it; between them the water ripples.
	vec2 lean = mix(ripple * 0.7 + w.xy * 0.10, s.lean * 0.55 + w.xy * 0.20 + (vec2(number, fract(number * 7.0)) - 0.5) * 0.05, s.there * seen);

	float here = -VERTEX.z;
	vec2 uv = SCREEN_UV + (lean * 0.02 + ripple * 0.02) * clamp(shore, 0.0, 1.0);
	float d = behind(uv, INV_PROJECTION_MATRIX) - here;
	if (d < 0.0) {
		uv = SCREEN_UV;
		d = behind(uv, INV_PROJECTION_MATRIX) - here;
	}
	vec3 thin = vec3(0.045, 0.36, 0.52), deep = vec3(0.008, 0.115, 0.33), tint = vec3(0.50, 0.86, 1.0), froth = vec3(0.86, 0.92, 0.95);
	float most = 0.80;
	if (season > 1.5) { thin = vec3(0.13, 0.15, 0.030); deep = vec3(0.035, 0.055, 0.018); tint = vec3(0.75, 0.80, 0.40); froth = vec3(0.42, 0.42, 0.20); most = 0.90; }
	else if (season > 0.5) { thin = vec3(0.12, 0.38, 0.52); deep = vec3(0.018, 0.12, 0.26); }
	float far = smoothstep(0.1, 3.4, shore + w.z * 0.5);
	float murk = min(1.0 - exp(-max(d, 0.0) * 1.0), most);
	vec3 bed = textureLod(screen, uv, 0.0).rgb * mix(vec3(1.0), tint, clamp(d * 0.9, 0.0, 1.0));
	vec3 body = mix(thin, deep, far) * (1.0 + 0.40 * w.z) * mix(1.0, 0.80 + 0.40 * number, seen);
	// Light gathers in the studs and is missing beside them.
	body *= mix(1.0, mix(mix(1.0, s.lit, 0.45), 1.28 + 0.2 * s.top, s.there), seen);

	// Surf: white studs along the shore, that come and go, and a few on the highest waves.
	float line = shore + 0.16 * sin(t * 0.7 + texture(noise_tex, c * 0.07).r * 14.0) + (number - 0.5) * 0.42;
	float foam = smoothstep(0.34, 0.24, line) * step(0.18, number);
	foam = max(foam, smoothstep(0.80, 0.92, w.z) * step(0.80, fract(number * 13.0)) * smoothstep(0.8, 2.0, shore));
	foam *= mix(0.7, s.there * 0.95 + 0.12, seen);
	if (season > 0.5 && season < 1.5) {
		// Plates of ice, four studs wide.
		vec2 q = floor((p + vec2(sin(t * 0.15), cos(t * 0.12)) * 0.04) / 0.8);
		float ice = step(hash(q + 5.0), smoothstep(2.6, 0.2, shore) * 0.9);
		froth = mix(froth, mix(vec3(0.62, 0.80, 0.88), vec3(0.82, 0.89, 0.93), hash(q)), ice);
		foam = max(foam, ice * 0.88);
	}
	float glint = step(0.95, fract(number * 31.0)) * smoothstep(0.90, 1.0, sin(t * (1.0 + number) + number * 60.0)) * smoothstep(0.03, 0.0, distance(p, s.middle + vec2(-0.02, -0.015))) * seen;

	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(vec3(lean.x, 1.0, lean.y)), 0.0)).xyz);
	ALBEDO = mix(body * murk, froth * mix(1.0, mix(0.8, 1.0, max(s.top, 1.0 - s.there)), seen), foam);
	EMISSION = bed * (1.0 - murk) * (1.0 - foam) + vec3(1.2) * glint;
	ROUGHNESS = mix(0.20, 0.40, foam) + 0.12 * smoothstep(0.02, 0.10, px);
	SPECULAR = 0.45;
	ALPHA = smoothstep(0.0, 0.03, d);
}
