// Small toys that are put in their places anew every frame: what is shot, and what lies on spells.
// COLOR: the toy's own paint times the copy's. INSTANCE_CUSTOM: glow, wobble, 0, 0.
shader_type spatial;
render_mode cull_back, specular_schlick_ggx;

#include "toy.gdshaderinc"
varying flat float stuff;
varying flat float glow;

void vertex() {
	stuff = UV.x;
	glow = INSTANCE_CUSTOM.x;
	// Sticks fast at its tip and swings about: the plunger that has just hit.
	float swing = INSTANCE_CUSTOM.y;
	VERTEX.x += swing * (0.3 - VERTEX.z) * (0.3 - VERTEX.z) * 0.9;
}

void fragment() {
	int k = int(stuff + 0.5);
	ALBEDO = COLOR.rgb;
	ROUGHNESS = TOY_ROUGH[k];
	METALLIC = TOY_METAL[k];
	CLEARCOAT = TOY_COAT[k];
	CLEARCOAT_ROUGHNESS = 0.12;
	SPECULAR = 0.5;
	RIM = k == 7 ? 0.0 : 0.2;
	RIM_TINT = 0.7;
	EMISSION = COLOR.rgb * (toy_light(k, dot(NORMAL, VIEW)) + glow);
}
