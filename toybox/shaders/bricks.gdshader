// Buildings of toy bricks: glossy plastic, one draw call for all bricks of a part.
// COLOR: the color (as on a screen), and in alpha how much light reaches that corner.
shader_type spatial;
render_mode cull_back, specular_schlick_ggx, diffuse_burley;

#include "bricks.gdshaderinc"
#include "bricks_look.gdshaderinc"

void vertex() {
	float shown;
	dress(VERTEX, COLOR, CUSTOM0, CUSTOM1);
	with_brick(VERTEX, NORMAL, CUSTOM0, CUSTOM1, CUSTOM2, shown);
	light = mix(1.0, light, shown);
}

void fragment() {
	Coat c = coat((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).y);
	ALBEDO = c.color;
	ROUGHNESS = c.rough;
	METALLIC = c.metal;
	SPECULAR = 0.5;
	CLEARCOAT = c.gloss;
	CLEARCOAT_ROUGHNESS = 0.16;
	AO = light;
	AO_LIGHT_AFFECT = 0.2;
	EMISSION = c.glow;
}
