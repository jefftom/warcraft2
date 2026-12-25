// A building that somebody is about to place: clear green plastic where it fits, red where it doesn't.
shader_type spatial;
render_mode cull_back, blend_mix, depth_prepass_alpha, shadows_disabled;

#include "bricks.gdshaderinc"
#include "bricks_look.gdshaderinc"
instance uniform float ghost = 1.0; // 1: may be placed here, 2: may not

void vertex() {
	float shown;
	DRESS
	wave(VERTEX, NORMAL, CUSTOM0, CUSTOM1, CUSTOM2);
	with_brick(VERTEX, NORMAL, CUSTOM0, CUSTOM1, CUSTOM2, shown);
}

void fragment() {
	vec3 g = ghost < 1.5 ? vec3(0.18, 0.95, 0.35) : vec3(1.0, 0.12, 0.08);
	float edge = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 1.5);
	ALBEDO = mix(plastic_at(paint, team, self.x, 1.0).color * mix(0.5, 1.0, light), g, 0.55);
	EMISSION = g * (0.12 + 0.6 * edge);
	ALPHA = mix(0.5, 0.95, edge) * (0.92 + 0.08 * sin(wind_time * 4.0));
	ROUGHNESS = 0.15;
}
