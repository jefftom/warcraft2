// Studs on a flat surface, worked out from the ray of sight for each point of the picture: little
// drums with a round edge, that hide what is behind them and throw a shadow. No triangles needed.

const float STUD = 0.2;          // from one to the next
const float STUD_R = 0.061;
const float STUD_H = 0.042;
const vec2 TO_SUN = vec2(-22.0, -14.0) / 21.0; // over the ground, for each unit of height

struct Studs {
	float there;  // how much of the point is stud
	float top;    // how much is the upper side of one
	vec2 lean;    // how its surface is turned
	vec2 middle;  // of the stud that is seen, or of the one next to the point
	float lit;    // less where a stud's shadow falls
};

float from_line(vec2 p, vec2 a, vec2 b) {
	vec2 d = b - a, q = p - a;
	return length(q - d * clamp(dot(q, d) / max(dot(d, d), 1e-8), 0.0, 1.0));
}

vec2 stud_at(vec2 p) {
	return (floor(p / STUD) + 0.5) * STUD;
}

/// p: where the ray of sight meets the surface; over: how far it goes over the ground while it comes down
/// from the height of a stud, toward the eye; px: how much ground one point of the picture covers.
Studs studs_on(vec2 p, vec2 over, float px) {
	Studs s;
	vec2 a = p + over, near = stud_at(a), far = stud_at(p);
	float dn = from_line(near, a, p) - STUD_R, df = from_line(far, a, p) - STUD_R;
	float soft = px * 0.75;
	bool first = dn < soft || dn < df;
	s.middle = first ? near : far;
	float d = first ? dn : df;
	s.there = smoothstep(soft, -soft, d);
	vec2 q = a - s.middle;
	float r = length(q), t = r - STUD_R;
	s.top = smoothstep(soft, -soft, t);
	// The edge of the upper side is rounded off; the wall looks away from the middle.
	vec2 way = q / max(r, 1e-5);
	vec2 rim = way * smoothstep(-0.016, 0.0, t) * 0.75;
	vec2 dir = p - a;
	float A = dot(dir, dir), B = dot(q, dir), C = r * r - STUD_R * STUD_R;
	float k = clamp((-B - sqrt(max(B * B - A * C, 0.0))) / max(A, 1e-8), 0.0, 1.0);
	vec2 wall = normalize(q + dir * k + vec2(1e-6)) * 2.2;
	s.lean = mix(wall, rim, s.top) * s.there;
	vec2 z = p + TO_SUN * STUD_H;
	float shade = min(from_line(stud_at(z), p, z), from_line(far, p, z)) - STUD_R;
	float blur = max(soft, 0.008);
	s.lit = 1.0 - smoothstep(blur, -blur, shade) * (1.0 - s.there);
	// And a little dark where it stands.
	s.lit *= 1.0 - 0.22 * exp(-max(df, 0.0) * 60.0) * (1.0 - s.there);
	return s;
}

/// Studs as far as the picture can show them: 1 near by, 0 when they are smaller than a few points.
float studs_seen(float px) {
	return 1.0 - smoothstep(0.030, 0.085, px);
}
