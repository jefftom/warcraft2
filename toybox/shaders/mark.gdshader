// Rings under the selected, bars over the hurt, and marks where an order goes, all of glossy plastic.
// INSTANCE_CUSTOM: kind (0 ring, 1 bar, 2 arrows that point inward, 3 ring of loose plates), share,
// thickness, how many pieces it has.
shader_type spatial;
render_mode skip_vertex_transform, unshaded, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled, depth_test_disabled;
varying flat vec4 data;
varying vec4 col;

void vertex() {
	data = INSTANCE_CUSTOM;
	col = COLOR;
	if (data.x > 0.5 && data.x < 1.5) {
		vec3 at = (VIEW_MATRIX * vec4(MODEL_MATRIX[3].xyz, 1.0)).xyz;
		float w = length(MODEL_MATRIX[0].xyz);
		VERTEX = at + vec3(VERTEX.x * w, -VERTEX.z * length(MODEL_MATRIX[2].xyz), 0.0);
	} else VERTEX = (MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

// Light from the upper left on something round: `n` is how it leans.
vec3 gloss(vec3 c, vec2 n) {
	float lit = dot(normalize(vec3(n, sqrt(max(0.0, 1.0 - dot(n, n))) + 0.15)), normalize(vec3(-0.45, -0.6, 0.66)));
	return c * mix(0.35, 1.15, smoothstep(-0.2, 0.9, lit)) + vec3(0.55) * smoothstep(0.93, 1.0, lit);
}

void fragment() {
	vec2 p = UV * 2.0 - 1.0; // y points to whoever looks
	vec3 c = col.rgb;
	float a = 0.0;
	if (data.x > 0.5 && data.x < 1.5) {
		// A row of studs in a dark frame.
		vec2 e = abs(p);
		vec2 px = min(fwidth(p) * 1.6, vec2(0.05, 0.4));
		bool rim = e.x > 1.0 - px.x || e.y > 1.0 - px.y;
		bool full = UV.x < data.y;
		float n = max(data.w, 1.0);
		vec2 q = vec2(fract(UV.x * n) * 2.0 - 1.0, p.y);
		float seam = smoothstep(1.0, 1.0 - fwidth(UV.x * n) * 2.5, abs(q.x));
		float r = length(q * vec2(1.0, 1.0));
		c = full ? c : vec3(0.02, 0.018, 0.02);
		vec3 stud = c * (1.12 - 0.28 * UV.y);
		stud *= mix(1.0, mix(1.45, 0.62, UV.y), smoothstep(0.62, 0.50, r));
		c = rim ? vec3(0.004) : mix(c * 0.35, stud, seam);
		a = 0.96;
	} else if (data.x < 0.5) {
		// A ring of plastic, round all along.
		float r = length(p), px = fwidth(r) * 1.2;
		float edge = 0.94, half_ = max(data.z * 0.5, px * 1.2), mid = edge - half_;
		float t = (r - mid) / half_;
		a = smoothstep(1.0, 1.0 - px / half_, abs(t)) * col.a;
		vec3 ring = gloss(c, p / max(r, 1e-3) * clamp(t, -1.0, 1.0) * 0.95);
		float shade = smoothstep(mid + half_ * 2.6, mid, r) * smoothstep(mid - half_ * 2.6, mid, r) * 0.35 * col.a; // it darkens the ground beside it
		c = mix(vec3(0.0), ring, a / max(a + shade * (1.0 - a), 1e-3));
		a = a + shade * (1.0 - a);
	} else if (data.x < 2.5) {
		// Four arrows that close in on the place.
		vec2 q = abs(p.x) > abs(p.y) ? vec2(p.y, abs(p.x)) : vec2(p.x, abs(p.y));
		float from = data.y; // where their tips are
		float along = q.y - from, wide = abs(q.x);
		float head = max(wide - along * 0.95, along - 0.26);
		float tail = max(wide - 0.085, max(0.2 - along, along - 0.46));
		float d = min(head, tail) - 0.02;
		float px = fwidth(d) * 1.2;
		a = smoothstep(px, -px, d - 0.035) * col.a;
		c = mix(vec3(0.005), c * mix(1.2, 0.75, smoothstep(0.0, 0.42, along)) + 0.25 * smoothstep(-0.05, -0.09, d), smoothstep(px, -px, d));
	} else {
		// Plates laid in a ring, each with a stud.
		float r = length(p), px = fwidth(r) * 1.2;
		float edge = 0.97, inner = edge - data.z;
		float n = max(data.w, 6.0);
		float k = (atan(p.y, p.x) / TAU + 0.5) * n;
		vec2 q = vec2((fract(k) - 0.5) * TAU / n * r, r - (edge + inner) * 0.5);
		float gap = abs(fract(k) - 0.5) * 2.0;
		float seg = smoothstep(0.90, 0.90 - fwidth(p.x) * n * 0.6, gap);
		a = smoothstep(edge, edge - px, r) * smoothstep(inner - px, inner, r) * seg * col.a;
		float stud = length(q) / max(data.z * 0.30, 1e-3);
		c *= 0.85 + 0.35 * smoothstep(1.0, 0.8, stud) * (1.0 - 0.8 * q.y / max(data.z, 1e-3));
		a = max(a, smoothstep(edge, 0.2, r) * 0.07 * col.a);
	}
	ALBEDO = c;
	ALPHA = a;
}
