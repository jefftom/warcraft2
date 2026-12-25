// Flames of transparent plastic, as toy fires have them: yellow at the foot, orange, red at the tip.
// They are solid pieces that sway. INSTANCE_CUSTOM: glow, age (0 to 1), a random number, 0.
shader_type spatial;
render_mode cull_back, specular_schlick_ggx, shadows_disabled;

#include "toy.gdshaderinc"
varying flat vec4 data;

void vertex() {
	data = INSTANCE_CUSTOM;
	float h = max(VERTEX.y, 0.0);
	float w = TIME * 9.0 + data.z * 40.0;
	VERTEX.x += sin(w - h * 5.0) * 0.16 * h * h;
	VERTEX.z += cos(w * 0.8 - h * 4.0) * 0.12 * h * h;
}

void fragment() {
	vec3 c = COLOR.rgb;
	ALBEDO = c * 0.6;
	ROUGHNESS = 0.08;
	CLEARCOAT = 1.0;
	CLEARCOAT_ROUGHNESS = 0.05;
	SPECULAR = 0.5;
	EMISSION = c * (toy_light(7, dot(NORMAL, VIEW)) * 1.15 + data.x);
}
