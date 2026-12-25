// Engines, ships, flyers and whoever else is built of stiff parts: a crowd like the painted
// figures (see figure.gdshader), but made of the same stuff as the buildings.
// CUSTOM0: color and kind of stuff. UV2.x: the bone that moves a corner. COLOR: the team's color,
// its alpha 1 less the flash of a blow. INSTANCE_CUSTOM: pose, the one before, share of that,
// and how hard it is to see.
shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;

#include "stuff.gdshaderinc"
global uniform float wind_time;
uniform sampler2D poses : filter_nearest, repeat_disable;
uniform sampler2D ao_tex : filter_linear_mipmap, repeat_disable, hint_default_white;

varying vec3 local;
varying vec4 paint;
varying vec3 turn_x;
varying vec3 turn_y;
varying vec3 turn_z;
varying flat vec4 team;
varying flat float hush;

mat4 pose(int row, int at) {
	mat4 m = mat4(0.0);
	m[0] = texelFetch(poses, ivec2(at, row), 0);
	m[1] = texelFetch(poses, ivec2(at + 1, row), 0);
	m[2] = texelFetch(poses, ivec2(at + 2, row), 0);
	return m;
}

void vertex() {
	local = VERTEX;
	paint = CUSTOM0;
	int at = int(UV2.x * 64.0) * 3;
	mat4 m = pose(int(INSTANCE_CUSTOM.x + 0.5), at);
	if (INSTANCE_CUSTOM.z > 0.004) m = m * (1.0 - INSTANCE_CUSTOM.z) + pose(int(INSTANCE_CUSTOM.y + 0.5), at) * INSTANCE_CUSTOM.z;
	vec4 v = vec4(VERTEX, 1.0);
	VERTEX = vec3(dot(m[0], v), dot(m[1], v), dot(m[2], v));
	turn_x = m[0].xyz;
	turn_y = m[1].xyz;
	turn_z = m[2].xyz;
	NORMAL = normalize(vec3(dot(turn_x, NORMAL), dot(turn_y, NORMAL), dot(turn_z, NORMAL)) + vec3(0.0, 1e-5, 0.0));
	team = COLOR;
	hush = INSTANCE_CUSTOM.w;
}

void fragment() {
	// Dots are missing of those who are hard to see.
	if (hush > 0.01 && fract(dot(floor(FRAGCOORD.xy), vec2(0.25, 0.5))) < hush) discard;
	vec3 flat_n = normalize(cross(dFdy(local), dFdx(local)));
	Stuff s = stuff_at(local * 1.7, paint, flat_n, team.rgb);
	float ao = texture(ao_tex, UV).r;
	ALBEDO = s.color * mix(0.55, 1.0, ao);
	ROUGHNESS = s.rough;
	METALLIC = s.metal;
	SPECULAR = 0.4;
	AO = ao;
	AO_LIGHT_AFFECT = 0.25;
	vec3 bump = vec3(dot(turn_x, s.slope), dot(turn_y, s.slope), dot(turn_z, s.slope)) * 0.6;
	NORMAL = normalize(NORMAL + (VIEW_MATRIX * MODEL_MATRIX * vec4(bump, 0.0)).xyz);
	RIM = 0.25;
	RIM_TINT = 0.6;
	EMISSION = s.color * 0.05 + vec3(1.0, 0.55, 0.3) * (1.0 - team.a) * 0.5;
	if (s.kind == 12) EMISSION = paint.rgb * 2.6 * (0.86 + 0.14 * sin(wind_time * 7.0 + local.x * 5.0 + MODEL_MATRIX[3].x));
}
