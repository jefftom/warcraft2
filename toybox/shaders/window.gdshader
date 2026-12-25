// The sun comes in through a window with bars. This lies over the finished picture and makes
// everything a little darker where the wall and the bars keep it out, whatever stands there.
shader_type spatial;
render_mode unshaded, depth_test_disabled, depth_draw_never, cull_disabled, blend_mul, shadows_disabled, fog_disabled;

uniform sampler2D depth_tex : hint_depth_texture, filter_nearest, repeat_disable;
uniform vec3 shade = vec3(0.72, 0.77, 0.90);
uniform vec3 sunny = vec3(1.10, 1.06, 0.98);

const vec2 SUN = vec2(20.0, 13.0) / 31.0;

void vertex() {
	POSITION = vec4(VERTEX.xy * 2.0, 1.0, 1.0);
}

float pane(float x, float half_width, float soft) {
	return smoothstep(half_width + soft, half_width - soft, abs(x));
}

void fragment() {
	float d = texture(depth_tex, SCREEN_UV).r;
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
#else
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, d, 1.0);
#endif
	vec3 w = (INV_VIEW_MATRIX * vec4(v.xyz / v.w, 1.0)).xyz;
	vec2 q = w.xz + SUN * w.y;
	// Along the light and across it; the same window falls again and again, a few tiles apart.
	q = vec2(q.x * 0.838 + q.y * 0.545, q.y * 0.838 - q.x * 0.545);
	q.x += 3.0 * sin(floor(q.y / 23.0) * 2.4);
	q = mod(q + vec2(4.0, 9.0), vec2(31.0, 23.0)) - vec2(15.5, 11.5);
	float light = pane(q.x, 12.6, 0.9) * pane(q.y, 8.6, 0.9);
	light *= 1.0 - 0.9 * pane(q.y, 0.42, 0.34);
	light *= 1.0 - 0.9 * pane(abs(q.x) - 4.2, 0.36, 0.34);
	ALBEDO = mix(shade, sunny, light);
}
