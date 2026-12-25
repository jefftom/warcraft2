// Tufts of grass, one draw call for each patch of ground.
shader_type spatial;
render_mode skip_vertex_transform, cull_disabled, specular_disabled, diffuse_lambert_wrap;

global uniform vec2 map_size;
global uniform float wind_time;
global uniform float season;
global uniform sampler2D built_map : filter_linear, repeat_disable;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;

varying vec3 tint;

void vertex() {
	vec3 root = MODEL_MATRIX[3].xyz;
	vec3 at = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float up = UV.y;
	float built = textureLod(built_map, root.xz / map_size, 0.0).r;
	float gone = smoothstep(0.35, 0.05, built);
	// Little of it sticks out of the snow, and not much more grows in the wastes.
	if (season > 0.5) gone *= step(season < 1.5 ? 0.86 : 0.62, INSTANCE_CUSTOM.y);
	vec3 gust = textureLod(noise_tex, root.xz * 0.03 - wind_time * vec2(0.035, 0.02), 0.0).rgb;
	vec2 sway = vec2(0.75, 0.4) * (gust.g - 0.4) * 0.24 + vec2(sin(wind_time * 2.1 + root.x * 3.1), cos(wind_time * 1.7 + root.z * 2.7)) * 0.018;
	at.xz += sway * up * up;
	at.y = mix(root.y - 0.03, at.y, gone);
	VERTEX = (VIEW_MATRIX * vec4(at, 1.0)).xyz;
	NORMAL = normalize((VIEW_MATRIX * vec4(sway.x, 1.0, sway.y, 0.0)).xyz);
	vec3 big = textureLod(noise_tex, root.xz * 0.021, 0.0).rgb;
	vec3 mid = textureLod(noise_tex, root.xz * 0.093 + 0.37, 0.0).rgb;
	float dry = smoothstep(0.60, 0.98, big.r * 0.65 + mid.r * 0.35);
	vec3 low = mix(vec3(0.030, 0.052, 0.010), vec3(0.095, 0.082, 0.024), dry);
	vec3 tip = mix(vec3(0.125, 0.245, 0.040), vec3(0.30, 0.29, 0.085), dry);
	if (season > 1.5) {
		low = vec3(0.07, 0.035, 0.018);
		tip = mix(vec3(0.30, 0.17, 0.07), vec3(0.36, 0.27, 0.15), dry);
	} else if (season > 0.5) {
		low = vec3(0.24, 0.21, 0.15);
		tip = vec3(0.40, 0.33, 0.20);
	}
	tint = mix(low, tip, up) * mix(vec3(0.72, 0.84, 0.76), vec3(1.10, 1.18, 0.96), big.g * 0.6 + mid.r * 0.4) * (0.85 + 0.3 * INSTANCE_CUSTOM.x);
	tint = mix(tint, mix(low, INSTANCE_CUSTOM.y > 0.5 ? vec3(0.78, 0.72, 0.60) : vec3(0.75, 0.55, 0.10), smoothstep(0.75, 0.9, up)), step(season > 0.5 ? 2.0 : 0.96, INSTANCE_CUSTOM.x));
}

void fragment() {
	ALBEDO = tint;
	ROUGHNESS = 1.0;
	if (!FRONT_FACING) NORMAL = -NORMAL;
	BACKLIGHT = tint * 0.5;
}
