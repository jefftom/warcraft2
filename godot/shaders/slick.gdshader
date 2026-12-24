// Oil on the water: dark, with colors that wander over it.
shader_type spatial;
render_mode depth_draw_never, specular_schlick_ggx;

global uniform float wind_time;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;

void fragment() {
	vec2 p = UV - 0.5;
	vec3 n = texture(noise_tex, UV * 0.35 + wind_time * 0.004).rgb;
	float edge = smoothstep(0.5, 0.33, length(p) + (n.g - 0.5) * 0.22);
	float film = n.r * 2.4 + n.b + wind_time * 0.05;
	vec3 rainbow = 0.5 + 0.5 * cos(6.283 * (film + vec3(0.0, 0.33, 0.67)));
	ALBEDO = mix(vec3(0.012, 0.011, 0.014), rainbow * 0.16, smoothstep(0.45, 0.75, n.g) * 0.7);
	ROUGHNESS = 0.12;
	SPECULAR = 0.7;
	ALPHA = edge * 0.88;
}
