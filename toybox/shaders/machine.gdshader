// Machines and ships of bricks, a whole crowd in one call. Which bone moves a brick stands in its
// corners, the poses of all bones in a picture, a row for each moment.
// CUSTOM0: the brick's middle, and a number of its own. CUSTOM1: which way up it lies flat. CUSTOM2: color and kind.
// UV: bone, half its height. UV2: shade, which one of all it is.
// COLOR: the team's color, its alpha 1 less the flash of a blow. INSTANCE_CUSTOM: pose, the one
// before, share of that, and how hard it is to see.
shader_type spatial;
render_mode cull_back, specular_schlick_ggx;

#include "plastic.gdshaderinc"
#include "bones.gdshaderinc"

varying vec4 paint;
varying float shade;
varying flat float random;
varying flat vec4 team;
varying flat float hush;

void vertex() {
	int at = int(UV.x + 0.5) * 3;
	mat4 m = pose_at(int(INSTANCE_CUSTOM.x + 0.5), at);
	if (INSTANCE_CUSTOM.z > 0.004) m = m * (1.0 - INSTANCE_CUSTOM.z) + pose_at(int(INSTANCE_CUSTOM.y + 0.5), at) * INSTANCE_CUSTOM.z;
	VERTEX = place(m, VERTEX);
	NORMAL = normalize(point(m, NORMAL) + vec3(0.0, 1e-5, 0.0));
	paint = vec4(from_srgb(CUSTOM2.rgb), CUSTOM2.a);
	shade = UV2.x;
	random = CUSTOM0.w;
	team = COLOR;
	hush = INSTANCE_CUSTOM.w;
}

void fragment() {
	// Dots are missing of those who are hard to see.
	if (hush > 0.01 && fract(dot(floor(FRAGCOORD.xy), vec2(0.25, 0.5))) < hush) discard;
	Plastic p = plastic_at(paint, team.rgb, random, shade);
	ALBEDO = p.color;
	ROUGHNESS = p.rough;
	METALLIC = p.metal;
	SPECULAR = 0.5;
	CLEARCOAT = p.coat;
	CLEARCOAT_ROUGHNESS = COAT_ROUGH;
	AO = shade;
	AO_LIGHT_AFFECT = 0.2;
	RIM = 0.2;
	RIM_TINT = 0.6;
	EMISSION = p.light + (vec3(0.9) + p.color) * (1.0 - team.a) * 0.45;
}
