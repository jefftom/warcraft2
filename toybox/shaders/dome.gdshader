// A shield of transparent plates over a place: brick by brick with thin gaps, bright where one looks along it.
// UV: around, up. `strength` fades it, `rise` builds it from the ground up.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;
uniform vec3 color = vec3(1.0, 0.8, 0.4);
uniform float strength = 0.0;
uniform float rise = 0.0;
uniform float around = 28.0;
uniform float rows = 9.0;

float some(vec2 p) {
	return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void fragment() {
	float row = floor(UV.y * rows);
	vec2 q = vec2(UV.x * around + 0.5 * mod(row, 2.0), UV.y * rows);
	vec2 cell = floor(q), f = fract(q);
	vec2 px = fwidth(q);
	vec2 e = min(f, 1.0 - f);
	float gap = smoothstep(0.05 + px.x, 0.05, e.x) + smoothstep(0.07 + px.y, 0.07, e.y);
	float when = smoothstep(0.0, 0.25, rise * 1.5 - UV.y - 0.25 * some(cell)); // each plate snaps in on its own
	float flash = smoothstep(0.0, 0.2, when) * smoothstep(1.0, 0.5, when);
	float side = 1.0 - abs(dot(normalize(NORMAL), VIEW));
	float body = 0.03 + 0.13 * some(cell + 7.0) * some(cell + 3.0) + 0.85 * pow(side, 2.6);
	float bright = body * (1.0 - 0.5 * clamp(gap, 0.0, 1.0)) + (0.06 + 0.3 * side) * clamp(gap, 0.0, 1.0) + 1.1 * flash;
	ALBEDO = color * bright * step(0.01, when) * strength * mix(1.0, 0.45, UV.y);
}
