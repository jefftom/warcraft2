// The bedroom as shiny things mirror it, and the light that comes back from its walls: a box with
// a window at the upper left, a second one behind, shelves full of toys, and a wooden floor.
shader_type sky;

global uniform float season;

float field(vec2 p, vec2 a, vec2 b, float soft) {
	vec2 k = smoothstep(a - soft, a + soft, p) * (1.0 - smoothstep(b - soft, b + soft, p));
	return k.x * k.y;
}

void sky() {
	vec3 d = EYEDIR;
	vec3 room = vec3(1.6, d.y > 0.0 ? 1.25 : 0.12, 1.4);
	vec3 t = room / max(abs(d), vec3(0.0001));
	float k = min(t.x, min(t.y, t.z));
	vec3 p = d * k;
	vec3 wall = vec3(0.74, 0.66, 0.52), sun = vec3(1.0, 0.93, 0.78) * 7.0, roof = vec3(0.95, 0.90, 0.82), wood = vec3(0.42, 0.27, 0.14);
	if (season > 1.5) { wall = vec3(0.42, 0.27, 0.18); sun = vec3(0.95, 0.48, 0.30) * 1.6; roof = vec3(0.50, 0.33, 0.22); wood = vec3(0.22, 0.12, 0.06); }
	else if (season > 0.5) { wall = vec3(0.60, 0.66, 0.76); sun = vec3(0.86, 0.94, 1.0) * 6.0; roof = vec3(0.82, 0.88, 0.96); wood = vec3(0.36, 0.31, 0.28); }
	vec3 c;
	if (k == t.y) c = d.y > 0.0 ? roof : wood;
	else {
		bool west = k == t.x && d.x < 0.0, north = k == t.z && d.z < 0.0;
		vec2 q = vec2(k == t.x ? p.z : p.x, p.y);
		c = wall * (0.72 + 0.35 * q.y);
		// Toys along the wall.
		float n = floor(q.x * 9.0);
		vec3 toy = 0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + n * 2.4);
		c = mix(c, toy * 0.55, step(q.y, 0.10 + 0.14 * fract(sin(n * 12.9) * 437.5)) * 0.8);
		if (west || north) {
			vec2 a = west ? vec2(-1.05, 0.30) : vec2(-1.25, 0.34), b = west ? vec2(0.05, 1.05) : vec2(-0.35, 1.0);
			float glass = field(q, a, b, 0.015);
			vec2 m = (q - a) / (b - a);
			glass *= smoothstep(0.022, 0.034, abs(m.x - 0.5)) * smoothstep(0.02, 0.034, abs(m.y - 0.5));
			c = mix(c, mix(sun, sun * vec3(0.75, 0.95, 1.15), smoothstep(0.3, 1.0, m.y)) * (west ? 1.0 : 0.6), glass);
		}
	}
	if (season > 1.5) c += vec3(1.0, 0.62, 0.28) * 9.0 * smoothstep(0.965, 0.985, dot(d, normalize(vec3(0.72, 0.52, -0.46)))); // the lamp
	COLOR = c;
}
