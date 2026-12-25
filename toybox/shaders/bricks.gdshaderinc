// How the bricks of a building move: they drop into their places while it is being built, come
// loose when it is hurt, and all fly apart when it falls. Every corner knows its brick:
// CUSTOM0: the brick's middle, and its place in the order of building (0..1).
// CUSTOM1: a random number, kind of stuff (/16), whether it may come loose, whether it is a stud.
// CUSTOM2: half its size (/1.5), another random number.
global uniform float wind_time;
instance uniform float build = 2.0;    // how much of it is there; over 1.5 it stands
instance uniform vec2 pace = vec2(0.01, 0.01); // the share of all bricks that are dropping, and that hover before they do
instance uniform vec3 hurt = vec3(0.0); // the share of bricks missing before, now, and how far the change has come
instance uniform vec4 fall = vec4(0.0, 0.0, 0.0, -1.0); // from where it is blown apart, and since when
instance uniform vec4 origin = vec4(0.0); // where this part sits in the building; w: 1 if the ground is water
instance uniform vec2 jolt = vec2(0.0); // leans, for a moment, when it is hit

vec3 spun(vec3 v, vec3 axis, float a) {
	float c = cos(a);
	return v * c + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - c);
}

float dice(float r, float k) {
	return fract(sin(r * 91.7 + k * 37.3) * 4375.85);
}

// A throw: up and out, a few hops, and at rest on one side. Gives the place of the brick's middle,
// and how it is turned: around `axis` by `angle`, and by `yaw` around the vertical.
vec3 thrown(vec3 from, vec3 speed, float t, vec3 half_size, float r, float ground, out vec3 axis, out float angle, out float yaw) {
	const float G = 9.0;
	bool side = dice(r, 1.0) < 0.5;
	axis = side ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
	float quarters = 1.0 + floor(dice(r, 2.0) * 4.0);
	// Flat ones come to lie on their broad side.
	float broad = side ? half_size.z : half_size.x;
	if (half_size.y < broad * 0.45 && mod(quarters, 2.0) > 0.5) quarters += 1.0;
	float rest = mod(quarters, 2.0) < 0.5 ? half_size.y : broad;
	float down = min(ground + rest, from.y);
	float t1 = (speed.y + sqrt(max(0.0, speed.y * speed.y + 2.0 * G * (from.y - down)))) / G;
	float v2 = (t1 * G - speed.y) * 0.34;
	float t2 = 2.0 * v2 / G;
	float v3 = v2 * 0.3;
	float t3 = 2.0 * v3 / G;
	float run = min(t, t1) + 0.45 * clamp(t - t1, 0.0, t2) + 0.2 * clamp(t - t1 - t2, 0.0, t3);
	float y;
	if (t < t1) y = from.y + speed.y * t - 0.5 * G * t * t;
	else if (t < t1 + t2) y = down + v2 * (t - t1) - 0.5 * G * (t - t1) * (t - t1);
	else if (t < t1 + t2 + t3) y = down + v3 * (t - t1 - t2) - 0.5 * G * (t - t1 - t2) * (t - t1 - t2);
	else y = down;
	float whole = t1 + t2 * 0.8;
	float share = clamp(t / whole, 0.0, 1.0);
	angle = 1.5708 * quarters * (dice(r, 3.0) < 0.5 ? -1.0 : 1.0) * share * (1.6 - 0.6 * share);
	yaw = (dice(r, 4.0) - 0.5) * 6.0 * (1.0 - (1.0 - share) * (1.0 - share));
	return vec3(from.x + speed.x * run, y, from.z + speed.z * run);
}

// Cloth waves, the more the further it is from its pole.
void wave(inout vec3 v, inout vec3 n, vec4 middle, vec4 about, vec4 size) {
	if (abs(about.g * 15.9375 - 7.5) > 0.4) return;
	float far = max(0.0, v.x - middle.x + size.x * 1.5 - 0.03);
	float a = wind_time * 5.5 - far * 11.0 + about.r * 30.0;
	v.z += sin(a) * far * 0.2;
	v.y -= far * far * 0.12 + cos(a * 0.7) * far * 0.03;
	n = normalize(n - vec3(sign(n.z) * (sin(a) * 0.2 - cos(a) * far * 2.2), 0.0, 0.0));
}

// Moves a corner with its brick. `shown` is less than 1 where the brick is not in its place.
void with_brick(inout vec3 v, inout vec3 n, vec4 middle, vec4 about, vec4 size, out float shown) {
	shown = 1.0;
	vec3 half_size = size.xyz * 1.5;
	float r = about.r;
	float r2 = size.w;
	vec3 mid = middle.xyz;
	if (fall.w >= 0.0) {
		float t = max(0.0, fall.w - r * 0.09 - middle.w * 0.05);
		vec3 at = mid + origin.xyz;
		vec3 away = at - fall.xyz;
		float big = max(half_size.x, max(half_size.y, half_size.z));
		float low = smoothstep(0.02, 0.3, middle.w);
		vec2 out_dir = normalize(away.xz + (vec2(r, r2) - 0.5) * 0.9 + 1e-3);
		float hard = mix(0.35, 1.0, low) / (1.0 + big * 1.4);
		vec3 speed = vec3(out_dir * (0.7 + 2.9 * r2), 1.2 + 4.6 * dice(r, 7.0)).xzy * hard;
		vec3 axis;
		float angle;
		float yaw;
		vec3 p = thrown(at, speed, t, half_size, r, origin.w > 0.5 ? -0.16 - half_size.y * 0.8 : 0.0, axis, angle, yaw);
		if (origin.w > 0.5) p.y += sin(wind_time * 1.7 + r * 40.0) * 0.02 * smoothstep(1.0, 3.0, t);
		// After a while somebody tidies up.
		float gone = smoothstep(0.0, 0.7, fall.w - 8.0 - r2 * 5.0);
		vec3 q = (v - mid) * (1.0 - gone);
		v = spun(spun(q, axis, angle), vec3(0.0, 1.0, 0.0), yaw) + p - origin.xyz - vec3(0.0, gone * 0.1, 0.0);
		n = spun(spun(n, axis, angle), vec3(0.0, 1.0, 0.0), yaw);
		shown = 1.0 - smoothstep(0.0, 0.25, t);
		return;
	}
	if (build < 1.5) {
		float x = (build - middle.w) / pace.x;
		if (x < 1.0) {
			float wait = clamp((middle.w - build) / pace.y, 0.0, 1.0);
			shown = 0.0;
			if (wait >= 1.0) {
				v = mid;
				return;
			}
			float high = 0.75 + 0.35 * r;
			float drop = clamp(x, 0.0, 1.0);
			float hover = (1.0 - drop) * sin(wind_time * 3.0 + r * 20.0);
			float tip = (1.0 - drop) * 0.22;
			vec3 q = (v - mid) * smoothstep(1.0, 0.6, wait);
			v = spun(q, normalize(vec3(r - 0.5, 0.0, r2 - 0.5) + 1e-3), tip * hover + tip) + mid;
			n = spun(n, normalize(vec3(r - 0.5, 0.0, r2 - 0.5) + 1e-3), tip * hover + tip);
			v.y += high * (1.0 - drop * drop) + 0.05 * hover;
			return;
		}
		// It has just snapped in: squashed for a moment.
		float s = (x - 1.0) * 1.6;
		float give = 0.3 * exp(-s * 2.2) * cos(s * 5.0) * (1.0 - smoothstep(2.0, 2.5, s));
		float base = mid.y - half_size.y;
		v.y = base + (v.y - base) * (1.0 - give);
		v.xz = mid.xz + (v.xz - mid.xz) * (1.0 + give * 0.35);
	}
	if (about.b > 0.5 && max(hurt.x, hurt.y) > 0.0) {
		float low = min(hurt.x, hurt.y);
		float high = max(hurt.x, hurt.y);
		if (r2 < high) {
			// Gone, or on its way out (or back, when somebody repairs it).
			float t = r2 < low ? 1.0 : hurt.x < hurt.y ? hurt.z : 1.0 - hurt.z;
			shown = 0.0;
			vec3 at = mid + origin.xyz;
			vec3 axis;
			float angle;
			float yaw;
			vec3 speed = vec3(normalize(at.xz + (vec2(r, r2) - 0.5) * 0.6 + 1e-3) * (0.9 + r), 1.6 + r).xzy;
			vec3 p = thrown(at, speed, t * 1.9, half_size, r, 0.0, axis, angle, yaw);
			vec3 q = (v - mid) * (1.0 - smoothstep(0.8, 1.0, t));
			v = spun(spun(q, axis, angle), vec3(0.0, 1.0, 0.0), yaw) + p - origin.xyz;
			n = spun(spun(n, axis, angle), vec3(0.0, 1.0, 0.0), yaw);
		} else if (r2 < high + 0.22) {
			// Loose, but still there.
			vec3 axis = normalize(vec3(r - 0.5, (r2 - 0.5) * 0.7, dice(r, 5.0) - 0.5) + 1e-3);
			float a = 0.2 * smoothstep(0.0, 0.25, high) * (0.4 + r);
			v = spun(v - mid, axis, a) + mid;
			n = spun(n, axis, a);
		}
	}
	float up = max(0.0, v.y + origin.y);
	v.xz += jolt * up * up * 0.12;
}
