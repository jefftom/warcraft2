// Smoke, dust, sparks and fire: soft discs that face the camera, all in one draw call.
// INSTANCE_CUSTOM: 0 smoke or 1 light, softness, turn, age.
shader_type spatial;
render_mode skip_vertex_transform, unshaded, depth_draw_never, cull_disabled, shadows_disabled, blend_premul_alpha;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
varying vec4 col;
varying vec4 data;

void vertex() {
	data = INSTANCE_CUSTOM;
	col = COLOR;
	vec3 at = (VIEW_MATRIX * vec4(MODEL_MATRIX[3].xyz, 1.0)).xyz;
	float s = length(MODEL_MATRIX[0].xyz);
	float a = data.z * 6.283;
	vec2 q = mat2(vec2(cos(a), sin(a)), vec2(-sin(a), cos(a))) * VERTEX.xz;
	VERTEX = at + vec3(q * s, 0.0);
}

void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float r = length(p);
	float n = texture(noise_tex, UV * 0.23 + data.z).g;
	float a = smoothstep(1.0, 0.1, r + (n - 0.5) * 0.9 * data.y);
	a *= col.a;
	vec3 c = col.rgb * mix(0.75 + 0.5 * n, 1.0, data.x);
	ALBEDO = c * a;
	ALPHA = a * (1.0 - data.x);
}
