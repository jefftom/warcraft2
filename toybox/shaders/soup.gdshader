// Bog slime: a glossy green puddle with a rounded edge that spreads and dries up again.
shader_type spatial;
render_mode cull_back, depth_draw_opaque, shadows_disabled;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform float spread = 0.0;
uniform float seed = 0.0;
uniform float clock = 0.0;
varying vec2 p;

float rim(vec2 q) {
	float a = atan(q.y, q.x);
	float wave = 0.84 + 0.055 * sin(a * 5.0 + seed) + 0.04 * sin(a * 8.0 + seed * 2.3) + 0.03 * sin(a * 3.0 + seed * 5.0);
	return wave * spread - length(q);
}

void vertex() {
	p = UV;
	NORMAL = vec3(0.0, 1.0, 0.0);
	VERTEX.y += 0.05 * smoothstep(0.0, 0.16, rim(UV));
}

void fragment() {
	float d = rim(p);
	if (d < 0.0) discard;
	vec2 e = vec2(0.02, 0.0);
	vec2 swirl = p * 1.1 + 0.06 * vec2(sin(clock * 0.7 + p.y * 6.0), cos(clock * 0.6 + p.x * 6.0));
	float n = texture(noise_tex, swirl * 0.11 + seed).g;
	float fat = smoothstep(0.60, 0.66, texture(noise_tex, swirl * 0.23 + seed * 0.3).g);
	vec3 c = mix(vec3(0.015, 0.06, 0.004), vec3(0.06, 0.20, 0.008), smoothstep(0.3, 0.7, n));
	c = mix(c, vec3(0.25, 0.46, 0.02), fat * 0.6);
	c *= mix(0.62, 1.0, smoothstep(0.0, 0.07, d));
	// Rounded at its rim, as a thick soup is.
	vec2 slope = -vec2(rim(p + e.xy) - d, rim(p + e.yx) - d) / e.x * smoothstep(0.12, 0.0, d) * 1.6;
	slope += (vec2(texture(noise_tex, swirl * 0.2 + e.xy * 0.2).g, texture(noise_tex, swirl * 0.2 + e.yx * 0.2).g) - texture(noise_tex, swirl * 0.2).g) * 3.0;
	ALBEDO = c;
	ROUGHNESS = 0.12;
	CLEARCOAT = 1.0;
	CLEARCOAT_ROUGHNESS = 0.06;
	EMISSION = c * 0.4;
	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(vec3(slope.x, 1.0, slope.y)), 0.0)).xyz);
}
