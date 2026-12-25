// The same figure with a skeleton of its own, for the stress test's comparison.
shader_type spatial;
render_mode specular_schlick_ggx;
uniform sampler2D skin : source_color, filter_linear_mipmap_anisotropic;
uniform float lift = 1.5;
instance uniform vec3 team : source_color = vec3(0.03, 0.16, 0.7);
#include "dye.gdshaderinc"

void fragment() {
	vec3 c = dye(texture(skin, UV).rgb, team);
	ALBEDO = c * lift;
	ROUGHNESS = 0.68;
	SPECULAR = 0.35;
	RIM = 0.35;
	RIM_TINT = 0.6;
	EMISSION = c * 0.09;
}
