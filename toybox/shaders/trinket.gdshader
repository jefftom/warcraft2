// Toys: dice, blocks, marbles, the wall of the pool, and what lies about on the floor. The mesh says
// by the alpha of its color what it is made of (Matter in view/Stock.cs), and by its UV which part
// of the picture is printed on it.
// INSTANCE_CUSTOM: a number for each, another, and 1 for things that make way where something is built.
shader_type spatial;
render_mode specular_schlick_ggx;

global uniform vec2 map_size;
global uniform sampler2D built_map : filter_linear, repeat_disable;
global uniform float season;
uniform sampler2D faces : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;

const vec3 SUN = vec3(-0.511, 0.792, -0.332);

varying vec3 world;
varying float up; // height over the floor
varying flat float seed;
varying flat float loose;

void vertex() {
	seed = INSTANCE_CUSTOM.x;
	loose = INSTANCE_CUSTOM.z;
	if (loose > 0.5) {
		VERTEX *= 1.0 - step(0.12, textureLod(built_map, MODEL_MATRIX[3].xz / map_size, 0.0).r);
		// One mesh does for all stickers.
		if (UV.y > 0.625 && UV.y < 0.75) UV.x += floor(INSTANCE_CUSTOM.y * 7.99) / 8.0;
		else if (UV.y > 0.75) UV.x += floor(INSTANCE_CUSTOM.y * 1.99) / 8.0;
	}
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	up = VERTEX.y;
}

void fragment() {
	int stuff = int(COLOR.a * 8.0);
	vec4 face = texture(faces, UV);
	if (face.a < 0.5) discard;
	vec3 c = COLOR.rgb * face.rgb;
	vec3 n = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz);
	vec3 cloud = texture(noise_tex, world.xz * 0.13 + world.y * 0.11).rgb;
	ROUGHNESS = 0.24 + 0.10 * cloud.g;
	SPECULAR = 0.5;
	if (stuff == 1) {
		// Blown-up vinyl: light shines through a little.
		ROUGHNESS = 0.16;
		SPECULAR = 0.65;
		EMISSION = c * 0.10;
	} else if (stuff == 2) ROUGHNESS = 0.48 + 0.15 * cloud.b;
	else if (stuff == 3) {
		// Glass: what one sees is a twist of color inside, bent by the ball, and light gathered on the far side.
		vec3 v = normalize((INV_VIEW_MATRIX * vec4(VIEW, 0.0)).xyz);
		vec3 r = refract(-v, n, 0.67);
		vec3 q = n + r * 0.95;
		float turn = atan(q.z, q.x + 0.001) + q.y * 2.6 + seed * 6.28;
		float band = smoothstep(0.05, 0.55, sin(turn * 2.0)) * smoothstep(1.0, 0.55, length(q));
		float white = smoothstep(0.75, 0.95, sin(turn * 2.0 + 2.2)) * smoothstep(1.0, 0.5, length(q));
		float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.0);
		vec3 clear = mix(vec3(0.55, 0.75, 0.72), c, 0.35) * 0.45;
		vec3 inner = mix(mix(clear, c, band), vec3(0.9), white * 0.7);
		float gathered = pow(clamp(dot(n, -SUN) * 0.5 + 0.62, 0.0, 1.0), 4.0);
		ALBEDO = inner * 0.45;
		EMISSION = inner * (0.10 + 1.1 * gathered) * (1.0 - rim * 0.6);
		ROUGHNESS = 0.03;
		SPECULAR = 0.7;
	} else if (stuff == 4) {
		ROUGHNESS = 0.95;
		SPECULAR = 0.15;
	} else if (stuff == 5) {
		METALLIC = 0.9;
		ROUGHNESS = 0.25;
	} else if (stuff == 6) EMISSION = c * 3.0;
	if (stuff != 3) {
		if (season > 0.5 && season < 1.5 && loose < 0.5 && stuff != 1) {
			// Cotton wool on top, for snow.
			float lie = smoothstep(0.55, 0.75, n.y + (cloud.g - 0.5) * 0.5) * step(0.25, up);
			c = mix(c, vec3(0.78, 0.84, 0.92) * (0.9 + 0.2 * cloud.b), lie);
			ROUGHNESS = mix(ROUGHNESS, 0.95, lie);
		} else if (season > 1.5) c *= vec3(0.92, 0.84, 0.74);
		ALBEDO = c * mix(0.62, 1.0, smoothstep(-0.05, 0.35, up + 1.0 - step(loose, 0.5)));
	}
}
