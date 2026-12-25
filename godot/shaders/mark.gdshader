// Rings under the selected, bars over the hurt, and marks where an order goes.
// INSTANCE_CUSTOM: kind (0 ring, 1 bar, 2 closing mark), share, thickness, 0.
shader_type spatial;
render_mode skip_vertex_transform, unshaded, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled, depth_test_disabled;
varying vec4 data;
varying vec4 col;

void vertex() {
	data = INSTANCE_CUSTOM;
	col = COLOR;
	if (data.x > 0.5 && data.x < 1.5) {
		vec3 at = (VIEW_MATRIX * vec4(MODEL_MATRIX[3].xyz, 1.0)).xyz;
		float w = length(MODEL_MATRIX[0].xyz);
		VERTEX = at + vec3(VERTEX.x * w, -VERTEX.z * length(MODEL_MATRIX[2].xyz), 0.0);
	} else VERTEX = (MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	vec3 c = col.rgb;
	float a = 0.0;
	if (data.x > 0.5 && data.x < 1.5) {
		vec2 e = abs(p);
		// A dark rim, at most a fifth of the height.
		vec2 px = min(fwidth(p) * 1.6, vec2(0.05, 0.4));
		bool rim = e.x > 1.0 - px.x || e.y > 1.0 - px.y;
		c = rim ? vec3(0.004) : UV.x < data.y ? c * (1.1 - 0.35 * UV.y) : vec3(0.02, 0.016, 0.012);
		a = 0.95;
	} else {
		float r = length(p);
		float soft = fwidth(r) * 1.3;
		float edge = 0.94, inner = edge - data.z;
		a = smoothstep(edge, edge - soft, r) * smoothstep(inner - soft, inner, r) * col.a;
		a = max(a, smoothstep(edge, 0.3, r) * 0.10 * col.a);
		c *= 1.0 + 0.25 * smoothstep(0.2, -0.8, p.y);
	}
	ALBEDO = c;
	ALPHA = a;
}
