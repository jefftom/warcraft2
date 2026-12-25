// Like toy.gdshader, for the few whose colors are painted on: the rubber chicken and the wind-up fish.
shader_type spatial;
render_mode cull_back, specular_schlick_ggx;
uniform sampler2D skin : source_color, filter_linear_mipmap;
varying flat float glow;

void vertex() {
	glow = INSTANCE_CUSTOM.x;
}

void fragment() {
	vec3 c = texture(skin, UV).rgb * COLOR.rgb;
	ALBEDO = c;
	ROUGHNESS = 0.32;
	CLEARCOAT = 0.4;
	CLEARCOAT_ROUGHNESS = 0.15;
	SPECULAR = 0.5;
	RIM = 0.2;
	RIM_TINT = 0.7;
	EMISSION = c * (0.10 + glow);
}
