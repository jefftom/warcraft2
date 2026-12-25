// The plastic of everything that is built of bricks: buildings, machines, ships.
// Kinds: 0 plastic, 1 plastic in the team's color (red says how bright, green how much white is in it), 2 glows, 3 chrome, 4 gold,
// 5 rubber, 6 clear (bubbles, windows: shown solid, but glassy).

struct Plastic {
	int kind;
	vec3 color;
	float rough;
	float metal;
	float coat; // for CLEARCOAT; its roughness is COAT_ROUGH
	vec3 light; // for EMISSION
};

const float COAT_ROUGH = 0.12;
const float COATS[8] = float[](0.55, 0.55, 0.0, 0.3, 0.3, 0.05, 1.0, 0.5);
const float ROUGHS[8] = float[](0.34, 0.32, 0.5, 0.2, 0.24, 0.72, 0.12, 0.34);

vec3 from_srgb(vec3 c) {
	return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float some(float random, float k) {
	return fract(sin(random * 91.7 + k * 12.9898) * 43758.5453);
}

/// paint: the color (linear) and kind / 16. random: 0 to 1, another for each brick. shade: 0 in the deepest corner, 1 in the open.
Plastic plastic_at(vec4 paint, vec3 team, float random, float shade) {
	Plastic p;
	p.kind = clamp(int(paint.a * 16.0 + 0.25), 0, 7);
	vec3 c = p.kind == 1 ? mix(team * paint.r, vec3(0.9), paint.g * 0.6) : paint.rgb;
	// No two bricks out of the box are quite alike.
	c *= 0.94 + 0.12 * some(random, 1.0);
	// Light that comes back out of a corner has the color of the plastic.
	p.color = c * mix(vec3(0.38) + 0.25 * c, vec3(1.0), shade);
	p.rough = clamp(ROUGHS[p.kind] + 0.08 * (some(random, 2.0) - 0.5), 0.05, 1.0);
	p.metal = p.kind == 3 ? 0.85 : p.kind == 4 ? 0.8 : 0.0;
	p.coat = COATS[p.kind];
	p.light = p.kind == 2 ? c * 2.4 : p.kind == 6 ? c * 0.22 : c * 0.03;
	return p;
}

vec3 swing(vec4 q, vec3 v) {
	return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

vec4 both(vec4 a, vec4 b) {
	return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz));
}

vec4 turn_of(mat3 m) {
	float t = m[0][0] + m[1][1] + m[2][2];
	vec4 q;
	if (t > 0.0) q = vec4(m[1][2] - m[2][1], m[2][0] - m[0][2], m[0][1] - m[1][0], 1.0 + t);
	else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) q = vec4(1.0 + m[0][0] - m[1][1] - m[2][2], m[0][1] + m[1][0], m[2][0] + m[0][2], m[1][2] - m[2][1]);
	else if (m[1][1] > m[2][2]) q = vec4(m[0][1] + m[1][0], 1.0 + m[1][1] - m[0][0] - m[2][2], m[1][2] + m[2][1], m[2][0] - m[0][2]);
	else q = vec4(m[2][0] + m[0][2], m[1][2] + m[2][1], 1.0 + m[2][2] - m[0][0] - m[1][1], m[0][1] - m[1][0]);
	return normalize(q);
}

struct Flight {
	vec3 at;   // where the brick's middle is
	vec4 turn; // how it is turned, seen from how it was built in
	float size;
};

/// A brick on its way after everything has burst: it flies off, tumbles, bounces, lies flat, and pops away in the end.
/// from: its middle when it let go, the ground (or the water) being y = 0. now: how it was turned then.
/// own, half_high: which way up it lies flat, and how high its middle is then. t: seconds since.
/// force: 1 for a cart, 2 for something big. pull: gravity, about 11. afloat: below 0 on land; on water the share of bricks that swim.
Flight fly(vec3 from, vec4 now, vec4 own, float half_high, float random, float t, float force, float pull, float afloat, float stays) {
	float a = some(random, 3.0) * TAU;
	vec2 out_ = normalize(from.xz + vec2(cos(a), sin(a)) * 0.14 + vec2(1e-4));
	vec2 v = out_ * (0.35 + 1.5 * some(random, 4.0)) * force + vec2(cos(a), sin(a)) * 0.35 * force;
	float up = (1.6 + 3.4 * some(random, 5.0)) * force * (0.75 + 0.25 * min(from.y, 2.0));
	bool wet = afloat >= 0.0;
	float bed = wet ? 0.0 : half_high;
	vec3 p = from;
	float left = t, down = 0.0;
	for (int i = 0; i < 5; i++) {
		float lasts = (up + sqrt(up * up + 2.0 * pull * max(p.y - bed, 0.0))) / pull;
		if (left < lasts) {
			p.xz += v * left;
			p.y += up * left - 0.5 * pull * left * left;
			left = -1.0;
			down += lasts;
			break;
		}
		left -= lasts;
		down += lasts;
		p.xz += v * lasts;
		p.y = bed;
		if (wet) break;
		up = (pull * lasts - up) * (0.36 + 0.16 * some(random, 6.0));
		v *= 0.55;
	}
	// It has to come to lie flat, on one side or the other, whatever it does on the way.
	float s = clamp(t / (down + 0.05), 0.0, 1.0);
	float b = some(random, 7.0) * TAU;
	vec4 flat_ = both(vec4(0.0, sin(b), 0.0, cos(b)), both(some(random, 8.0) < 0.35 ? vec4(1.0, 0.0, 0.0, 0.0) : vec4(0.0, 0.0, 0.0, 1.0), vec4(-own.xyz, own.w)));
	if (dot(flat_, now) < 0.0) flat_ = -flat_;
	vec4 lies = normalize(mix(now, flat_, smoothstep(0.25, 1.0, s)));
	float whole = some(random, 9.0) < 0.5 ? 1.0 : 2.0;
	float spin = whole * PI * (1.0 - (1.0 - s) * (1.0 - s));
	Flight f;
	f.turn = both(vec4(vec3(out_.y, 0.0, -out_.x) * sin(spin), cos(spin)), lies);
	f.size = 1.0;
	float gone = stays * (0.75 + 0.5 * some(random, 10.0));
	if (wet && left >= 0.0) {
		bool swims = some(random, 11.0) < afloat;
		p.xz += v * 0.45 * (1.0 - exp(-1.4 * left));
		if (swims) {
			float w = left * 2.6 + random * 40.0;
			p.y = half_high * 0.25 + sin(w) * 0.025 - 0.22 * exp(-3.0 * left) * cos(left * 7.0);
			f.turn = both(vec4(sin(w * 0.8) * 0.08, 0.0, cos(w * 0.7) * 0.08, 0.99), f.turn);
		} else {
			p.y = -0.16 * left - 0.1 * left * left;
			gone = min(gone, 1.8);
		}
	}
	f.size = 1.0 - smoothstep(gone, gone + 0.35, t);
	f.at = p;
	return f;
}
