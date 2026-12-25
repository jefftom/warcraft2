// Everything loose that flies about: bricks, studs, hearts, confetti. The processor says once how it is
// thrown (view/Rubble.cs), and the way it takes is worked out here from the time that has passed since.
// MODEL_MATRIX does not place it but carries numbers:
//   [0] where it starts, [1] how fast, [2] when it lands, the ground there, the ground where it comes to lie
//   (or -100: water), [3] when it was thrown, how long it lasts, a random number.
// COLOR: its color, and its size in the alpha. INSTANCE_CUSTOM: gravity, way, spin, glow.
// Ways: 0 bounces and lies about, 1 hops and spins like a coin, 2 rises and sways, 3 flutters down,
// 4 grows, stands there and goes, 5 the coin that flies to `goal` in the end, 6 flies tip first and sticks.
shader_type spatial;
render_mode skip_vertex_transform, cull_back, specular_schlick_ggx;

#include "toy.gdshaderinc"
uniform float now = 0.0;
uniform vec3 extent = vec3(0.1); // half its size each way
uniform vec3 goal = vec3(0.0);
uniform bool painted = false; // its colors are in a picture
uniform sampler2D skin : source_color, filter_linear_mipmap;
const float WATER = -0.2;

varying flat float stuff;
varying flat vec3 paint;
varying flat float glow;

float some(float s, float k) {
	return fract(sin(s * 91.7 + k * 12.9898) * 43758.5453);
}

mat3 about(vec3 a, float r) {
	float c = cos(r), s = sin(r), k = 1.0 - c;
	return mat3(vec3(c + a.x * a.x * k, a.x * a.y * k + a.z * s, a.x * a.z * k - a.y * s),
		vec3(a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.y * a.z * k + a.x * s),
		vec3(a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k));
}

void vertex() {
	mat4 m = MODEL_MATRIX;
	vec3 start = m[0].xyz, v = m[1].xyz;
	float lands = m[2].x, h1 = m[2].y, h2 = m[2].z;
	float t = now - m[3].x, life = m[3].y, seed = m[3].z;
	float g = INSTANCE_CUSTOM.x, spin = INSTANCE_CUSTOM.z;
	int way = int(INSTANCE_CUSTOM.y + 0.5);
	float size = COLOR.a;
	paint = COLOR.rgb;
	stuff = painted ? 3.0 : UV.x;
	glow = INSTANCE_CUSTOM.w;
	bool wet = h2 < -50.0;
	vec3 at = start;
	mat3 turn = mat3(1.0);
	if (t < 0.0 || t > life) size = 0.0;

	if (way == 0 || way == 1 || way == 5) {
		// Three bounces, each lower than the one before.
		float e = way == 0 ? 0.3 + 0.2 * some(seed, 1.0) : 0.55;
		float fast = g * lands - v.y;
		float t2 = 2.0 * e * fast / g, t3 = t2 * e, t4 = t3 * e;
		float a = min(t, lands), b = clamp(t - lands, 0.0, t2), c = clamp(t - lands - t2, 0.0, t3), d = clamp(t - lands - t2 - t3, 0.0, t4);
		if (wet) { b = 0.0; c = 0.0; d = 0.0; }
		at.xz += v.xz * (a + 0.55 * b + 0.3 * c + 0.12 * d);
		float left = spin * ((lands - a) + (wet ? 0.0 : 0.75 * (t2 - b) + 0.45 * (t3 - c) + 0.2 * (t4 - d)));
		if (way == 0) {
			// It lies on its bottom, on a side or on its studs in the end.
			float lie = some(seed, 2.0);
			mat3 rest = about(vec3(0.0, 1.0, 0.0), some(seed, 3.0) * TAU);
			if (lie > 0.85) rest *= about(vec3(1.0, 0.0, 0.0), PI);
			else if (lie > 0.68) rest *= about(vec3(1.0, 0.0, 0.0), PI * 0.5);
			else if (lie > 0.5) rest *= about(vec3(0.0, 0.0, 1.0), PI * 0.5);
			vec3 roll = normalize(vec3(v.z, 0.0, -v.x) + (vec3(some(seed, 4.0), some(seed, 5.0), some(seed, 6.0)) - 0.5) * 1.6 + vec3(1e-4, 0.0, 0.0));
			turn = about(roll, -left) * rest;
		} else {
			turn = about(vec3(0.0, 1.0, 0.0), t * spin + seed * 6.0) * about(vec3(1.0, 0.0, 0.0), 0.25 * sin(t * 3.0 + seed * 9.0));
		}
		float under = way == 0 ? dot(abs(vec3(turn[0].y, turn[1].y, turn[2].y)), extent) * size : extent.y * size;
		if (t < lands) at.y = start.y + v.y * t - 0.5 * g * t * t + under * smoothstep(0.0, lands, t);
		else if (wet) {
			// Goes under, comes up again and bobs.
			float w = t - lands;
			at.y = WATER + extent.y * size * 0.35 - 0.3 * exp(-2.6 * w) * sin(min(w * 5.0, 9.0)) + 0.018 * sin(w * 2.3 + seed * 20.0);
			at.xz += v.xz * 0.3 * (1.0 - exp(-1.5 * w));
			turn = about(vec3(1.0, 0.0, 0.0), 0.12 * sin(w * 1.9 + seed * 9.0)) * about(vec3(0.0, 0.0, 1.0), 0.12 * sin(w * 1.6 + seed * 5.0)) * turn;
		} else {
			float hop = 0.0, u = e * fast;
			if (c <= 0.0) hop = u * b - 0.5 * g * b * b;
			else if (d <= 0.0) hop = u * e * c - 0.5 * g * c * c;
			else hop = u * e * e * d - 0.5 * g * d * d;
			at.y = mix(h1, h2, clamp((t - lands) / max(t2 + t3 + t4, 0.01), 0.0, 1.0)) + max(hop, 0.0) + under;
		}
		float ends = smoothstep(life - 0.45, life, t);
		if (way == 0) size *= 1.0 - ends * ends;
		else if (way == 1) {
			at.y += ends * ends * 1.3;
			size *= 1.0 - ends * ends;
		} else {
			float go = smoothstep(life - 0.75, life, t);
			at = mix(at, goal, go * go) + vec3(0.0, sin(go * PI) * 1.2, 0.0);
			size *= 1.0 - 0.75 * go * go;
		}
	} else if (way == 2) {
		// Drifts upward facing whoever looks, swaying.
		float slow = (1.0 - exp(-1.6 * t)) / 1.6;
		at += v * slow + vec3(0.0, 0.35 * t, 0.0);
		float sway = sin(t * 3.2 + seed * 20.0);
		at += normalize(INV_VIEW_MATRIX[0].xyz) * sway * 0.07;
		turn = mat3(normalize(INV_VIEW_MATRIX[0].xyz), normalize(INV_VIEW_MATRIX[1].xyz), normalize(INV_VIEW_MATRIX[2].xyz)) * about(vec3(0.0, 1.0, 0.0), sin(t * spin + seed * 7.0) * 0.6) * about(vec3(0.0, 0.0, 1.0), sway * 0.28);
		float grow = smoothstep(0.0, 0.18, t);
		size *= grow * (1.0 + 0.35 * sin(grow * PI)) * (1.0 - smoothstep(life - 0.3, life, t));
	} else if (way == 3) {
		// Thrown up, then the air holds it: paper, petals, feathers.
		float k = 2.6, slow = (1.0 - exp(-k * t)) / k;
		at += v * slow;
		float fall = g * max(0.0, t - slow);
		at.xz += vec2(sin(t * 2.6 + seed * 30.0), cos(t * 2.1 + seed * 17.0)) * 0.16 * min(t, 1.0);
		float floor_ = wet ? WATER + 0.01 : h1 + 0.012 + 0.012 * some(seed, 7.0);
		at.y -= fall;
		float lies = smoothstep(floor_ + 0.12, floor_, at.y);
		at.y = max(at.y, floor_);
		mat3 flat_ = about(vec3(0.0, 1.0, 0.0), some(seed, 3.0) * TAU) * about(vec3(1.0, 0.0, 0.0), -PI * 0.5);
		vec3 a = normalize(vec3(some(seed, 4.0) - 0.5, some(seed, 5.0) * 0.4, some(seed, 6.0) - 0.5) + vec3(1e-3));
		turn = about(a, (1.0 - lies) * (t * spin + seed * 6.0) ) * flat_;
		size *= 1.0 - smoothstep(life - 0.3, life, t);
	} else if (way == 6) {
		// An arrow: looks where it flies, stays in the ground where it comes down, and quivers.
		float a = min(t, lands), w = max(t - lands, 0.0);
		vec3 go = normalize(vec3(v.x, v.y - g * a, v.z) + vec3(0.0, 1e-4, 1e-4));
		vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), go) + vec3(1e-5, 0.0, 0.0));
		turn = mat3(x, cross(go, x), go);
		at.xz += v.xz * a;
		at.y += v.y * a - 0.5 * g * a * a;
		turn *= about(vec3(1.0, 0.0, 0.0), 0.35 * exp(-5.0 * w) * sin(w * 48.0));
		at -= go * extent.z * size * 0.75; // only its tip goes in
		size *= 1.0 - smoothstep(life - 0.3, life, t);
	} else {
		// Springs up out of nothing, stands and shrinks again.
		float grow = clamp(t / 0.32, 0.0, 1.0);
		size *= (1.0 + 1.9 * pow(grow - 1.0, 3.0) + 0.9 * pow(grow - 1.0, 2.0)) * (1.0 - smoothstep(life - 0.35, life, t));
		size = max(size, 0.0);
		at += v * t;
		turn = about(vec3(0.0, 1.0, 0.0), t * spin + seed * TAU);
	}
	VERTEX = (VIEW_MATRIX * vec4(at + turn * (VERTEX * size), 1.0)).xyz;
	NORMAL = normalize((VIEW_MATRIX * vec4(turn * NORMAL, 0.0)).xyz);
	if (size <= 0.0) VERTEX = vec3(0.0, 0.0, 1000.0);
}

void fragment() {
	int k = int(stuff + 0.5);
	vec3 c = painted ? texture(skin, UV).rgb : paint;
	ALBEDO = c;
	ROUGHNESS = TOY_ROUGH[k];
	METALLIC = TOY_METAL[k];
	CLEARCOAT = TOY_COAT[k];
	CLEARCOAT_ROUGHNESS = 0.12;
	SPECULAR = 0.5;
	RIM = k == 7 ? 0.0 : 0.2;
	RIM_TINT = 0.7;
	EMISSION = c * (toy_light(k, dot(NORMAL, VIEW)) + glow);
}
