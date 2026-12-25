// A crowd in one draw call. Every pose of every clip lies ready in `poses`, one row each,
// three texels to a bone; a figure is a mix of two of them.
// INSTANCE_CUSTOM: row of the pose, row of the one it comes from, share of that, the tool in hand.
// COLOR: the team's color, and in alpha 1 less how brightly it flashes from a blow.
shader_type spatial;
render_mode specular_schlick_ggx;

uniform sampler2D poses : filter_nearest, repeat_disable;
uniform sampler2D skin : source_color, filter_linear_mipmap_anisotropic;
uniform ivec4 tools = ivec4(-1);
uniform float lift = 1.5;

uniform float mild = 0.0; // less light and color for skins that are bright already

varying flat vec4 team;

mat4 bones(int row, ivec4 at, vec4 w) {
	mat4 m = mat4(0.0);
	for (int i = 0; i < 4; i++) {
		if (w[i] <= 0.0) continue;
		m[0] += texelFetch(poses, ivec2(at[i], row), 0) * w[i];
		m[1] += texelFetch(poses, ivec2(at[i] + 1, row), 0) * w[i];
		m[2] += texelFetch(poses, ivec2(at[i] + 2, row), 0) * w[i];
	}
	return m;
}

void vertex() {
	ivec4 bone = ivec4(CUSTOM0 + 0.5);
	ivec4 at = bone * 3;
	mat4 m = bones(int(INSTANCE_CUSTOM.x + 0.5), at, CUSTOM1);
	if (INSTANCE_CUSTOM.z > 0.004) {
		mat4 o = bones(int(INSTANCE_CUSTOM.y + 0.5), at, CUSTOM1);
		m = m * (1.0 - INSTANCE_CUSTOM.z) + o * INSTANCE_CUSTOM.z;
	}
	vec4 v = vec4(VERTEX, 1.0);
	VERTEX = vec3(dot(m[0], v), dot(m[1], v), dot(m[2], v));
	NORMAL = normalize(vec3(dot(m[0].xyz, NORMAL), dot(m[1].xyz, NORMAL), dot(m[2].xyz, NORMAL)));
	// Workers carry one thing at a time; the others shrink to nothing.
	int held = int(INSTANCE_CUSTOM.w + 0.5);
	for (int i = 0; i < 4; i++) if (tools[i] >= 0 && bone.x == tools[i] && i != held) VERTEX = vec3(0.0);
	team = COLOR;
}

#include "dye.gdshaderinc"

void fragment() {
	vec3 c = dye(texture(skin, UV).rgb, team.rgb);
	c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), mild);
	ALBEDO = c * lift;
	ROUGHNESS = 0.68;
	SPECULAR = 0.35;
	RIM = 0.35;
	RIM_TINT = 0.6;
	EMISSION = c * 0.09 + vec3(1.0, 0.55, 0.3) * (1.0 - team.a) * 0.5;
}
