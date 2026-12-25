// A raft of soap bubbles on the bath water: real little domes, clear in the middle, with colors
// that wander over their skin. UV2.x: a number for each bubble.
shader_type spatial;
render_mode specular_schlick_ggx, depth_draw_opaque, cull_back;

global uniform float wind_time;
varying float number;
varying vec3 way;

void vertex() {
	number = UV2.x;
	way = NORMAL;
	float t = wind_time * (0.6 + number) + number * 40.0;
	// They bob, and wobble like jelly.
	VERTEX += NORMAL * 0.012 * sin(t * 2.1 + NORMAL.y * 4.0);
	VERTEX.y += 0.014 * sin(t);
}

void fragment() {
	float edge = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.0);
	float film = way.y * 1.3 + way.x * 0.5 + number * 3.0 + wind_time * 0.05;
	vec3 sheen = 0.5 + 0.5 * cos(6.283 * (film + vec3(0.0, 0.33, 0.67)));
	ALBEDO = mix(vec3(0.75, 0.88, 0.95), sheen, 0.55) * 0.7;
	EMISSION = sheen * edge * 0.22;
	ROUGHNESS = 0.03;
	SPECULAR = 0.8;
	ALPHA = mix(0.30, 0.92, edge);
}
