// The fog of war: what nobody has seen yet lies under a dark blue blanket with stars; what is only
// remembered is dim. Laid over the finished picture, by the place on the floor below each spot.
shader_type spatial;
render_mode unshaded, depth_test_disabled, depth_draw_never, cull_disabled, blend_premul_alpha, shadows_disabled, fog_disabled;

global uniform vec2 map_size;
uniform sampler2D seen : filter_linear, repeat_disable; // red: in sight, green: explored
uniform sampler2D depth_tex : hint_depth_texture, filter_nearest, repeat_disable;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;

void vertex() {
	POSITION = vec4(VERTEX.xy * 2.0, 1.0, 1.0);
}

void fragment() {
	float d = texture(depth_tex, SCREEN_UV).r;
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
#else
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, d, 1.0);
#endif
	vec3 w = (INV_VIEW_MATRIX * vec4(v.xyz / v.w, 1.0)).xyz;
	vec2 p = w.xz, uv = p / map_size, px = 0.7 / map_size;
	vec2 s = texture(seen, uv).rg * 0.4 + (texture(seen, uv + px).rg + texture(seen, uv - px).rg + texture(seen, uv + vec2(px.x, -px.y)).rg + texture(seen, uv + vec2(-px.x, px.y)).rg) * 0.15;
	s = smoothstep(vec2(0.12), vec2(0.9), s);
	// The room around the map is there for everybody to see.
	float off = length(max(max(-p, p - map_size), vec2(0.0)));
	s = max(s, vec2(smoothstep(0.1, 1.6, off)));
	// The blanket: where the ray of sight meets it, not where it meets what lies below.
	vec3 eye = CAMERA_POSITION_WORLD;
	vec2 at = eye.xz + (w.xz - eye.xz) * (eye.y - 1.0) / (eye.y - w.y);
	vec3 fold = texture(noise_tex, at * 0.035).rgb, low = texture(noise_tex, at * 0.035 + vec2(0.006, 0.008)).rgb;
	float light = 0.75 + (fold.r - low.r) * 7.0 + 0.25 * (fold.g - 0.5);
	vec2 cell = floor(at / 3.2), l = at / 3.2 - cell - 0.5 - 0.25 * sin(cell.yx * 7.0 + cell * 3.0);
	float a = atan(l.y, l.x) + cell.x, r = length(l) * 3.2;
	float star = smoothstep(0.02, -0.02, r - 0.30 * (0.72 + 0.28 * cos(a * 5.0)));
	vec3 blanket = mix(vec3(0.030, 0.052, 0.135), vec3(0.16, 0.20, 0.34), star) * light;
	float keep = mix(0.42, 1.0, s.r);
	ALBEDO = blanket * (1.0 - s.g) + vec3(0.012, 0.020, 0.045) * (1.0 - s.r) * s.g;
	ALPHA = 1.0 - keep * s.g;
}
