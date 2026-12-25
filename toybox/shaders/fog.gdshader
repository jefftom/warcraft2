// The fog of war, laid over the finished picture: every spot is darkened by what the
// player knows of the ground below it.
shader_type spatial;
render_mode unshaded, depth_test_disabled, depth_draw_never, cull_disabled, blend_mul, shadows_disabled, fog_disabled;

global uniform vec2 map_size;
uniform sampler2D seen : filter_linear, repeat_disable; // red: in sight, green: explored
uniform sampler2D depth_tex : hint_depth_texture, filter_nearest, repeat_disable;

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
	vec2 p = (INV_VIEW_MATRIX * vec4(v.xyz / v.w, 1.0)).xz;
	vec2 uv = p / map_size;
	vec2 px = 0.7 / map_size;
	vec2 s = texture(seen, uv).rg * 0.4 + (texture(seen, uv + px).rg + texture(seen, uv - px).rg + texture(seen, uv + vec2(px.x, -px.y)).rg + texture(seen, uv + vec2(-px.x, px.y)).rg) * 0.15;
	s = smoothstep(vec2(0.12), vec2(0.9), s);
	float off = length(max(max(-p, p - map_size), vec2(0.0)));
	ALBEDO = mix(mix(vec3(0.0), mix(vec3(0.20, 0.24, 0.33), vec3(1.0), s.r), s.g), vec3(1.0), smoothstep(0.0, 0.5, off)); // the room around the map is there for all to see
}
