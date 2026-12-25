// The light of a lamp in dusty air: a cone, brightest above, soft at its sides and at its foot.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;
uniform vec3 color = vec3(1.0, 0.8, 0.4);
uniform float strength = 0.0;
varying float high;

void vertex() {
	high = VERTEX.y;
}

void fragment() {
	float side = abs(dot(normalize(NORMAL), VIEW));
	ALBEDO = color * strength * 0.34 * pow(side, 1.4) * mix(0.35, 1.0, high) * smoothstep(0.0, 0.06, high) * smoothstep(1.0, 0.75, high);
}
