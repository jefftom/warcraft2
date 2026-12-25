// Oil on the water: round plates of dark plastic that rise and fall, with colors that wander over them.
// The alpha of the color is a number for each plate.
shader_type spatial;
render_mode specular_schlick_ggx;

global uniform float wind_time;
varying vec4 paint;
varying vec3 world;

void vertex() {
	paint = COLOR;
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	VERTEX.y += 0.018 * sin(wind_time * 1.3 + world.x * 1.4 + world.z * 0.9) + 0.012 * sin(wind_time * 2.1 + COLOR.a * 40.0);
}

void fragment() {
	float face = clamp(dot(NORMAL, VIEW), 0.0, 1.0);
	float film = world.x * 0.35 + world.z * 0.22 + paint.a * 0.35 + (1.0 - face) * 1.6 + wind_time * 0.045 + 0.3 * sin(world.x * 1.3 - world.z * 1.7 + wind_time * 0.2);
	vec3 sheen = 0.5 + 0.5 * cos(6.283 * (film + vec3(0.0, 0.33, 0.67)));
	ALBEDO = paint.rgb;
	EMISSION = sheen * sheen * (0.030 + 0.16 * pow(1.0 - face, 1.5));
	ROUGHNESS = 0.08;
	SPECULAR = 0.75;
	CLEARCOAT = 0.8;
	CLEARCOAT_ROUGHNESS = 0.05;
}
