// What is left of a machine: the same mesh as in machine.gdshader, but every brick goes its own way.
// INSTANCE_CUSTOM: the pose it was in, how high above the ground it was, seconds since, and -1 on land or
// the share of its bricks that swim.
shader_type spatial;
render_mode cull_back, specular_schlick_ggx;

#include "plastic.gdshaderinc"
#include "bones.gdshaderinc"
uniform float force = 1.0;
uniform float pull = 11.0;
uniform float stays = 6.0;

varying vec4 paint;
varying float shade;
varying flat float random;
varying flat vec4 team;

void vertex() {
	mat4 m = pose_at(int(INSTANCE_CUSTOM.x + 0.5), int(UV.x + 0.5) * 3);
	vec3 middle = place(m, CUSTOM0.xyz);
	// Parts that nobody saw stay unseen.
	float size = length(point(m, vec3(1.0, 0.0, 0.0)));
	mat3 turn = mat3(normalize(point(m, vec3(1.0, 0.0, 0.0)) + 1e-6), normalize(point(m, vec3(0.0, 1.0, 0.0)) + 1e-6), normalize(point(m, vec3(0.0, 0.0, 1.0)) + 1e-6));
	random = CUSTOM0.w;
	float mine = fract(random + MODEL_MATRIX[3].x * 0.731 + MODEL_MATRIX[3].z * 0.417);
	Flight f = fly(middle + vec3(0.0, INSTANCE_CUSTOM.y, 0.0), turn_of(turn), CUSTOM1, UV.y, mine, INSTANCE_CUSTOM.z, force, pull, INSTANCE_CUSTOM.w, stays);
	VERTEX = f.at + swing(f.turn, VERTEX - CUSTOM0.xyz) * f.size * min(size, 1.5);
	NORMAL = normalize(swing(f.turn, NORMAL) + vec3(0.0, 1e-5, 0.0));
	paint = vec4(from_srgb(CUSTOM2.rgb), CUSTOM2.a);
	shade = mix(UV2.x, 1.0, clamp(INSTANCE_CUSTOM.z * 4.0, 0.0, 1.0));
	team = COLOR;
}

void fragment() {
	Plastic p = plastic_at(paint, team.rgb, random, shade);
	ALBEDO = p.color;
	ROUGHNESS = p.rough;
	METALLIC = p.metal;
	SPECULAR = 0.5;
	CLEARCOAT = p.coat;
	CLEARCOAT_ROUGHNESS = COAT_ROUGH;
	RIM = 0.2;
	RIM_TINT = 0.6;
	EMISSION = p.light;
}
