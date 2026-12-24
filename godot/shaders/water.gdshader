shader_type spatial;
render_mode depth_draw_never, specular_schlick_ggx;

global uniform vec2 map_size;
global uniform float wind_time;
global uniform float season;
global uniform sampler2D ground_map : filter_linear, repeat_disable;
uniform sampler2D waves : filter_linear_mipmap, repeat_enable; // slope, net of foam, height
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform sampler2D screen : hint_screen_texture, filter_linear, repeat_disable;
uniform sampler2D depth_tex : hint_depth_texture, filter_nearest, repeat_disable;
uniform vec3 deep : source_color = vec3(0.03, 0.17, 0.24);
uniform vec3 shallow : source_color = vec3(0.09, 0.34, 0.36);

varying vec3 world;

void vertex() {
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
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

void fragment() {
	vec2 p = world.xz;
	float t = wind_time;
	vec2 a = texture(waves, p * 0.16 + vec2(0.013, 0.009) * t).rg;
	vec2 b = texture(waves, p.yx * 0.27 - vec2(0.011, -0.016) * t).rg;
	vec2 s = (a + b - 1.0) * 0.55;
	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(vec3(s.x, 1.0, s.y)), 0.0)).xyz);

	float shore = (texture(ground_map, p / map_size).a - 0.5) * -8.0; // out from the land
	float here = -VERTEX.z;
	vec2 uv = SCREEN_UV + s * 0.03 * clamp(shore, 0.0, 1.0);
	float d = behind(uv, INV_PROJECTION_MATRIX) - here;
	if (d < 0.0) {
		uv = SCREEN_UV;
		d = behind(uv, INV_PROJECTION_MATRIX) - here;
	}
	float murk = max(1.0 - exp(-max(d, 0.0) * 2.6), smoothstep(0.0, 1.3, shore) * 0.93);
	vec3 bed = textureLod(screen, uv, 0.0).rgb * mix(vec3(1.0), vec3(0.45, 0.85, 0.85), clamp(d * 1.5, 0.0, 1.0));
	vec3 body = mix(shallow, deep, smoothstep(0.1, 1.8, shore));

	// Foam laps at the land in slow bands.
	float web = texture(waves, p * 0.35 + s * 0.2).b;
	float n = texture(noise_tex, p * 0.13 + t * 0.004).g;
	float lap = smoothstep(0.16, 0.0, shore - 0.05 * sin(t * 0.9 + n * 9.0) - 0.05);
	float band = smoothstep(0.12, 0.0, abs(fract(shore * 0.8 - t * 0.07 + n * 0.5) - 0.5) * 2.0 - 0.02) * smoothstep(1.9, 0.3, shore);
	float foam = clamp(lap * (0.16 + web * 0.75) + band * web * 0.55, 0.0, 1.0);

	float ice = 0.0, wall = 0.0;
	vec3 lid = vec3(0.0);
	vec2 drift = (texture(noise_tex, p * 0.031).rg - 0.5);
	if (season > 1.5) {
		// The water of the wastes: green, still, with scum that drifts about.
		body = mix(vec3(0.115, 0.125, 0.035), vec3(0.035, 0.05, 0.020), smoothstep(0.1, 2.5, shore));
		foam *= 0.35;
		float raft = texture(noise_tex, p * 0.062 + vec2(0.003, -0.002) * t + drift * 0.05).g * 0.66 + texture(noise_tex, p * 0.31).g * 0.34;
		ice = smoothstep(0.56, 0.60, raft - smoothstep(1.0, 7.0, shore) * 0.07) * smoothstep(0.02, 0.3, shore) * 0.8;
		lid = mix(vec3(0.075, 0.10, 0.022), vec3(0.15, 0.17, 0.04), smoothstep(0.56, 0.7, raft));
	} else if (season > 0.5) {
		// Ice: a sheet along the land that breaks up into floes farther out.
		body = mix(vec3(0.05, 0.20, 0.26), vec3(0.015, 0.085, 0.14), smoothstep(0.1, 2.5, shore));
		foam *= 0.3;
		float off = shore + drift.x * 4.0;
		float open = smoothstep(0.4, 3.0, off);
		vec2 q = p + vec2(sin(t * 0.11 + p.y * 0.2), cos(t * 0.09 + p.x * 0.2)) * 0.12 * open;
		float limit = mix(0.95, -0.12, open);
		float web1 = texture(waves, q * 0.11).b, web2 = texture(waves, (q - vec2(0.0, 0.1)) * 0.11).b;
		ice = 1.0 - smoothstep(limit - 0.06, limit + 0.01, web1);
		wall = (1.0 - smoothstep(limit - 0.06, limit + 0.01, web2)) * (1.0 - ice);
		lid = mix(vec3(0.34, 0.52, 0.62), vec3(0.62, 0.72, 0.80), smoothstep(0.3, 0.65, n * 0.5 + texture(noise_tex, p * 0.05).g * 0.5));
	}
	foam = max(foam, max(ice, wall));
	vec3 froth = mix(vec3(0.82, 0.88, 0.86), lid, ice / max(foam, 0.001));
	froth = mix(froth, vec3(0.10, 0.26, 0.34), wall);
	NORMAL = normalize(mix(NORMAL, normalize((VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz), max(ice, wall) * 0.85));
	ALBEDO = mix(body * 0.8, froth, foam);
	EMISSION = bed * (1.0 - murk) * (1.0 - foam);
	ALBEDO *= mix(murk, 1.0, foam);
	ROUGHNESS = mix(season > 1.5 ? 0.2 : 0.07, season > 0.5 ? 0.5 : 0.8, foam);
	SPECULAR = 0.5;
	METALLIC = 0.0;
	ALPHA = smoothstep(0.0, 0.10, d);
}
