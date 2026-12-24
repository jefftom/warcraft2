// The ground: six kinds of soil that grow into each other by their height, so that
// stones stick out of the grass rather than fade into it.
shader_type spatial;

global uniform vec2 map_size;
global uniform sampler2D ground_map : filter_linear, repeat_disable; // forest, dirt, rock, distance to the shore
global uniform sampler2D built_map : filter_linear, repeat_disable;
uniform sampler2DArray soil : source_color, filter_linear_mipmap_anisotropic, repeat_enable; // grass, dry grass, dirt, forest, rock, sand
uniform sampler2DArray soil_n : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
global uniform float season; // 0 summer, 1 winter, 2 wastes
uniform sampler2D waves : filter_linear_mipmap, repeat_enable; // blue: a net, for the cracks
uniform float outside = 0.0;

varying vec3 world;

void vertex() {
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

const float MEAN[6] = float[](0.11, 0.17, 0.15, 0.06, 0.2, 0.42);
const vec3 SNOWY[6] = vec3[](vec3(0.60, 0.67, 0.78), vec3(0.33, 0.32, 0.20), vec3(0.20, 0.155, 0.12), vec3(0.36, 0.42, 0.52), vec3(0.26, 0.29, 0.33), vec3(0.44, 0.54, 0.62));
const vec3 BURNT[6] = vec3[](vec3(0.205, 0.118, 0.070), vec3(0.24, 0.19, 0.14), vec3(0.075, 0.056, 0.047), vec3(0.10, 0.066, 0.051), vec3(0.055, 0.047, 0.05), vec3(0.165, 0.092, 0.036));

void add(float layer, float amount, vec2 uv, vec2 dx, vec2 dy, inout vec4 col, inout vec4 nor, inout float total) {
	if (amount < 0.01) return;
	vec4 c = textureGrad(soil, vec3(uv, layer), dx, dy);
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	c.rgb *= 0.55; // the old renderer is lit more strongly
#endif
	if (season > 0.5) {
		// The same soil under snow, or burnt by the sun: its light and dark stay, its color goes.
		float lum = dot(c.rgb, vec3(0.3, 0.6, 0.1));
		int k = int(layer + 0.5);
		vec3 to = season < 1.5 ? SNOWY[k] : BURNT[k];
		float grain = clamp(lum / MEAN[k], 0.3, 2.0);
		c.rgb = to * (season < 1.5 && k != 2 && k != 4 ? mix(1.0, grain, k == 3 ? 0.35 : 0.16) : mix(1.0, grain, 0.8));
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		c.rgb *= 0.55;
#endif
	}
	float w = amount * pow(c.a + 0.12, 3.0) * 8.0;
	w = max(w, amount * 0.02);
	col += c * w;
	nor += textureGrad(soil_n, vec3(uv, layer), dx, dy) * w;
	total += w;
}

void fragment() {
	vec2 p = world.xz;
	vec4 g = texture(ground_map, p / map_size);
	float built = texture(built_map, p / map_size).r;
	vec3 big = texture(noise_tex, p * 0.021).rgb;
	vec3 mid = texture(noise_tex, p * 0.093 + 0.37).rgb;
	float rag = (mid.g - 0.5) * 0.7 + (texture(noise_tex, p * 0.31).b - 0.5) * 0.35;
	float shore = (g.a - 0.5) * 8.0;

	float forest = smoothstep(0.28, 0.72, g.r + rag * 0.5);
	float dirt = smoothstep(0.36, 0.64, max(g.g, built * 0.8) + rag * 0.55);
	float rock = smoothstep(0.3, 0.7, g.b * 0.9 + rag * 0.5);
	float sand = 1.0 - smoothstep(0.16, 0.62, shore + rag * 0.75);
	float dry = smoothstep(0.60, 0.98, big.r * 0.65 + mid.r * 0.35 + rag * 0.15);
	if (season > 0.5 && season < 1.5) dry = smoothstep(0.86, 1.0, big.r * 0.65 + mid.r * 0.35 + rag * 0.35) * 0.8;

	float left = 1.0;
	float w_sand = sand; left -= w_sand;
	float w_dirt = dirt * left; left -= w_dirt;
	float w_rock = rock * left; left -= w_rock;
	float w_forest = forest * left; left -= w_forest;

	vec2 dx = dFdx(p), dy = dFdy(p);
	vec4 col = vec4(0.0), nor = vec4(0.0);
	float total = 0.0;
	vec2 turned = mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8)) * p;
	vec2 tdx = mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8)) * dx, tdy = mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8)) * dy;
	add(0.0, left * (1.0 - dry), p * 0.23, dx * 0.23, dy * 0.23, col, nor, total);
	add(1.0, left * dry, turned * 0.21, tdx * 0.21, tdy * 0.21, col, nor, total);
	add(2.0, w_dirt, p * 0.26, dx * 0.26, dy * 0.26, col, nor, total);
	add(3.0, w_forest, turned * 0.25, tdx * 0.25, tdy * 0.25, col, nor, total);
	add(4.0, w_rock, p * 0.36, dx * 0.36, dy * 0.36, col, nor, total);
	add(5.0, w_sand, turned * 0.3, tdx * 0.3, tdy * 0.3, col, nor, total);
	col /= total;
	nor /= total;

	// Broad drifts of light and dark keep the eye from finding the pattern.
	float drift = big.g * 0.6 + mid.r * 0.4;
	vec3 c = col.rgb * (season < 0.5 ? mix(vec3(0.72, 0.84, 0.76), vec3(1.10, 1.18, 0.96), drift) : season < 1.5 ? mix(vec3(0.70, 0.80, 0.97), vec3(1.06, 1.04, 1.0), smoothstep(0.2, 0.75, drift)) : mix(vec3(0.74, 0.70, 0.72), vec3(1.25, 1.18, 1.06), drift));
	if (season > 1.5) {
		// Baked earth cracks where it is driest, and each crack has a lit far lip.
		float parched = smoothstep(0.42, 0.68, big.b) * left;
		vec2 bend = (mid.rg - 0.5) * 0.05;
		float net = texture(waves, p * 0.17 + bend).b, lip = texture(waves, (p - vec2(0.03, 0.04)) * 0.17 + bend).b;
		c *= (1.0 + 0.25 * parched * smoothstep(0.45, 0.8, lip)) * (1.0 - 0.7 * parched * smoothstep(0.5, 0.85, net));
	}
	float wet = 1.0 - smoothstep(-0.1, 0.42, shore + (mid.b - 0.5) * 0.25);
	c *= mix(1.0, 0.5, wet);
	ALBEDO = c * 1.25 * (1.0 - 0.35 * outside);
	ROUGHNESS = mix(nor.a, 0.35, wet * 0.8);
	SPECULAR = mix(0.25, 0.5, wet);
	AO = nor.b;
	AO_LIGHT_AFFECT = 0.45;

	vec3 up = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz);
	vec2 s = (nor.rg * 2.0 - 1.0) * 0.9;
	if (season > 0.5 && season < 1.5) {
		// Snow evens everything out, and the wind lays it in long low waves.
		float cover = left + w_forest * 0.6;
		s = s * mix(1.0, 0.3, cover) + (texture(noise_tex, p * 0.047).rg - 0.5) * 0.55 * cover;
		ROUGHNESS = mix(ROUGHNESS, 0.62, cover);
	}
	vec3 n = normalize(vec3(up.x + s.x, up.y, up.z + s.y));
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
}
