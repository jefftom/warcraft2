// The toy people, a crowd in one draw call. They are made of stiff parts: every pose of every clip lies
// ready in `poses`, one row each, three texels to a bone.
// UV2.x: the bone that moves a corner, and by its fraction how much the next one does (capes and plumes).
// INSTANCE_CUSTOM: the pose (between two rows, too), the one it comes from, the share of that, and what is
// in the hand, its fraction being a number of the figure's own. A share below 0 means it has fallen apart,
// that many seconds ago; then the second number makes every fall another one.
// COLOR: the team's color, and in alpha 1 less how brightly it flashes from a blow.
shader_type spatial;
render_mode specular_schlick_ggx;

global uniform float wind_time;
uniform sampler2D poses : filter_nearest, repeat_disable;
uniform sampler2D skin : source_color, filter_linear_mipmap_anisotropic;
uniform vec4 parts[32]; // the middle of the part that a bone belongs to, and how high that lies in the end, see figure.py
uniform int part_of[32];
uniform ivec4 tools = ivec4(-1);
uniform ivec4 marks = ivec4(-1); // the bones of the head, of what swings on it, of the hat and of the moustache
uniform vec3 neck;
uniform vec3 crown; // where the hat stands
uniform vec4 eye_right = vec4(0.0); // place and half size
uniform vec4 eye_left = vec4(0.0);
uniform vec3 lid : source_color = vec3(0.9, 0.7, 0.5);

// Silly switches
uniform float head_size = 1.0;
uniform float hat_size = 0.0;
uniform float tache_size = 0.0;
uniform float gravity = 9.5;

varying flat vec4 team;
varying vec3 rest;
varying flat float shut;
varying flat float on_head;

const float LIES = 7.0; // seconds until the parts are swept away

mat4 row_of(int row, int at) {
	mat4 m = mat4(0.0);
	m[0] = texelFetch(poses, ivec2(at, row), 0);
	m[1] = texelFetch(poses, ivec2(at + 1, row), 0);
	m[2] = texelFetch(poses, ivec2(at + 2, row), 0);
	return m;
}

mat4 pose(float row, int bone, float next) {
	int r = int(row);
	float f = row - float(r);
	mat4 m = row_of(r, bone * 3);
	if (f > 0.02) m = m * (1.0 - f) + row_of(r + 1, bone * 3) * f;
	if (next > 0.0) m = m * (1.0 - next) + row_of(r, bone * 3 + 3) * next;
	return m;
}

float dice(float a, float b) {
	return fract(sin(a * 12.9898 + b * 78.233) * 43758.5453);
}

vec3 moved(mat4 m, vec3 v) {
	return vec3(dot(m[0], vec4(v, 1.0)), dot(m[1], vec4(v, 1.0)), dot(m[2], vec4(v, 1.0)));
}

mat3 about_x(float a) {
	return mat3(vec3(1.0, 0.0, 0.0), vec3(0.0, cos(a), sin(a)), vec3(0.0, -sin(a), cos(a)));
}

mat3 about_y(float a) {
	return mat3(vec3(cos(a), 0.0, -sin(a)), vec3(0.0, 1.0, 0.0), vec3(sin(a), 0.0, cos(a)));
}

void vertex() {
	float which = UV2.x * 64.0 + 0.004;
	int bone = int(which);
	float next = which - float(bone);
	next = next < 0.012 ? 0.0 : next;
	rest = VERTEX;
	vec3 v = VERTEX;
	bool head = bone == marks.x || bone == marks.y || bone == marks.z || bone == marks.w;
	on_head = bone == marks.x ? 1.0 : 0.0;
	if (bone == marks.z) v = crown + (v - crown) * hat_size;
	if (bone == marks.w) v = parts[marks.w].xyz + (v - parts[marks.w].xyz) * tache_size;
	if (head) v = neck + (v - neck) * head_size;
	// Workers carry one thing at a time; the others shrink to nothing.
	int held = int(INSTANCE_CUSTOM.w);
	float own = fract(INSTANCE_CUSTOM.w);
	bool gone = false;
	for (int i = 0; i < 4; i++) if (tools[i] == bone && i != held) gone = true;
	mat4 m = pose(INSTANCE_CUSTOM.x, bone, next);
	float share = INSTANCE_CUSTOM.z;
	if (share > 0.004) m = m * (1.0 - share) + pose(INSTANCE_CUSTOM.y, bone, next) * share;
	vec3 n = normalize(vec3(dot(m[0].xyz, NORMAL), dot(m[1].xyz, NORMAL), dot(m[2].xyz, NORMAL)));
	vec3 p = moved(m, v);
	float hit = 1.0 - COLOR.a;
	shut = 0.0;
	if (share < -0.0001) {
		// Falls apart: every part flies by itself, bounces three times and lies there.
		float t = -share;
		float seed = INSTANCE_CUSTOM.y;
		int part = part_of[bone];
		float id = float(part) + 1.0;
		vec4 mid = parts[bone];
		vec3 c = moved(m, mid.xyz);
		float low = abs(mid.w);
		float side = dice(seed, id) * 6.2832;
		float speed = mix(0.5, 1.5, dice(seed, id + 20.0)) * (bone == marks.x || head ? 1.5 : 1.0);
		vec3 go = vec3(sin(side), 0.0, cos(side)) * speed + vec3(0.0, 0.0, -0.5);
		float up = mix(2.0, 3.9, dice(seed, id + 40.0)) * (head ? 1.25 : 1.0);
		float y = c.y;
		float left = min(t, LIES);
		vec3 at = c;
		float roll = 0.0;
		for (int i = 0; i < 4; i++) {
			float fall = (up + sqrt(up * up + 2.0 * gravity * max(0.0, y - low))) / gravity;
			float part_t = min(left, fall);
			at.xz += go.xz * part_t;
			roll += part_t * length(go.xz);
			left -= fall;
			if (left <= 0.0) {
				y = y + up * part_t - 0.5 * gravity * part_t * part_t;
				break;
			}
			up = (gravity * fall - up) * 0.42;
			y = low;
			go *= 0.55;
			if (i == 3) y = low;
		}
		at.y = y;
		// Everything comes to rest on a broad side, and heads with the face up.
		float air = 1.0 - exp(-t * 2.6);
		float turns = floor(1.0 + dice(seed, id + 60.0) * 3.0) + (mid.w < 0.0 ? 0.0 : 0.5);
		turns = head ? -(0.5 + 2.0 * floor(1.0 + dice(seed, id + 60.0) * 2.0)) : dice(seed, id + 5.0) > 0.5 ? turns : -turns;
		mat3 spin = about_y((dice(seed, id + 80.0) - 0.5) * 7.0 * air) * about_x(turns * 3.14159 * air);
		// In the end they hop back into nothing, one after the other.
		float away = clamp((t - LIES - dice(seed, id + 90.0) * 0.9) / 0.45, 0.0, 1.0);
		float size = 1.0 - away * away;
		at.y += sin(away * 3.14159) * 0.35;
		// The way it was held is forgotten in the air.
		float still = clamp(t * 3.0, 0.0, 1.0);
		vec3 q = mix(p - c, v - mid.xyz, still);
		p = at + spin * q * size;
		n = normalize(spin * mix(n, NORMAL, still));
		shut = head ? 1.0 : 0.0;
	} else {
		// A blow flattens them for a moment.
		p *= vec3(1.0 + 0.13 * hit, 1.0 - 0.20 * hit, 1.0 + 0.13 * hit);
		float blink = fract(wind_time * 0.27 + own * 7.0 + sin(wind_time * 0.11 + own * 40.0) * 0.4);
		shut = max(hit > 0.05 ? 1.0 : 0.0, blink < 0.035 ? 1.0 : 0.0);
	}
	if (gone) p = vec3(0.0);
	VERTEX = p;
	NORMAL = n;
	team = COLOR;
}

#include "dye.gdshaderinc"

void fragment() {
	vec3 raw = texture(skin, UV).rgb;
	if (shut > 0.5 && on_head > 0.5 && rest.z > 0.0) {
		// Closed eyes: skin over them, and a line where the lids meet.
		vec4 e = rest.x < 0.0 ? eye_right : eye_left;
		vec2 d = (rest.xy - e.xy) / max(e.zw, vec2(0.001));
		if (e.z > 0.0 && dot(d, d) < 1.45) {
			float line = abs(d.y + 0.18 - 0.35 * d.x * d.x);
			raw = mix(vec3(0.02), lid, smoothstep(0.10, 0.17, line + max(0.0, abs(d.x) - 0.9) * 3.0));
		}
	}
	vec3 c = dye(raw, team.rgb);
	ALBEDO = c;
	ROUGHNESS = 0.42;
	SPECULAR = 0.45;
	CLEARCOAT = 0.55;
	CLEARCOAT_ROUGHNESS = 0.16;
	RIM = 0.22;
	RIM_TINT = 0.55;
	EMISSION = c * 0.10 + vec3(1.0, 0.62, 0.35) * (1.0 - team.a) * 0.45;
}
