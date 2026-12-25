// Clear bricks: windows, bulbs and bubbles.
shader_type spatial;
render_mode cull_back, blend_mix, depth_draw_opaque, specular_schlick_ggx, shadows_disabled;

#include "bricks.gdshaderinc"
#include "bricks_look.gdshaderinc"

void vertex() {
	float shown;
	DRESS
	wave(VERTEX, NORMAL, CUSTOM0, CUSTOM1, CUSTOM2);
	with_brick(VERTEX, NORMAL, CUSTOM0, CUSTOM1, CUSTOM2, shown);
}

void fragment() {
	float edge = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.0);
	ALBEDO = paint.rgb;
	ALPHA = mix(0.3, 0.85, edge);
	ROUGHNESS = 0.06;
	SPECULAR = 0.8;
	CLEARCOAT = 1.0;
	CLEARCOAT_ROUGHNESS = 0.04;
	EMISSION = paint.rgb * edge * 0.25;
}
