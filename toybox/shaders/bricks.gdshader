// Buildings of toy bricks: glossy plastic, one draw call for all bricks of a part.
// COLOR: the color (as on a screen), and in alpha how much light reaches that corner.
shader_type spatial;
render_mode cull_back, specular_schlick_ggx, diffuse_burley;

#include "bricks.gdshaderinc"
#include "bricks_look.gdshaderinc"

void vertex() {
	float shown;
	DRESS
	wave(VERTEX, NORMAL, CUSTOM0, CUSTOM1, CUSTOM2);
	with_brick(VERTEX, NORMAL, CUSTOM0, CUSTOM1, CUSTOM2, shown);
	light = mix(1.0, light, shown);
}

void fragment() {
	Plastic p = coat((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).y);
	ALBEDO = p.color;
	ROUGHNESS = p.rough;
	METALLIC = p.metal;
	SPECULAR = 0.5;
	CLEARCOAT = p.coat;
	CLEARCOAT_ROUGHNESS = COAT_ROUGH;
	AO = light;
	AO_LIGHT_AFFECT = 0.2;
	EMISSION = p.light;
}
