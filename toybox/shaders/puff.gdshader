// Whatever is flat and faces the camera: cotton puffs, paper flames, comic stars, twinkles, signs.
// All in one draw call. INSTANCE_CUSTOM: which one, a number for it, turn (0 to 1), age (0 to 1).
// 0 cotton (number: how fast it is eaten away), 1 light (softness), 2 paper flame, 3 comic burst (spikes),
// 4 twinkle, 5 a sign out of `signs` (which cell), 6 a little star of foil, 7 soap bubble.
shader_type spatial;
render_mode skip_vertex_transform, unshaded, depth_draw_never, cull_disabled, shadows_disabled, blend_premul_alpha;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform sampler2D signs : source_color, filter_linear_mipmap, repeat_disable;
varying vec4 col;
varying flat vec4 data;

void vertex() {
	data = INSTANCE_CUSTOM;
	col = COLOR;
	vec3 at = (VIEW_MATRIX * vec4(MODEL_MATRIX[3].xyz, 1.0)).xyz;
	float s = length(MODEL_MATRIX[0].xyz);
	int kind = int(data.x + 0.5);
	float a = data.z * TAU;
	if (kind == 0 || kind == 7) a = 0.0; // these turn on their own, or their light would turn along
	if (kind == 5) {
		// Pops up a little too large, stands, and is gone.
		float up = clamp(data.w * 7.0, 0.0, 1.0);
		s *= up * (1.0 + 0.55 * sin(up * PI)) * (1.0 - smoothstep(0.86, 1.0, data.w));
		at *= 1.0 - min(1.6 / max(-at.z, 2.0), 0.3); // before everything that stands there, but just as large
		s *= 1.0 - min(1.6 / max(-at.z, 2.0), 0.3);
	}
	if (kind == 1) {
		// In front of the ground it stands on, or that would cut it off in a straight line.
		float near = min(s * 1.3 / max(-at.z, 2.0), 0.4);
		at *= 1.0 - near;
		s *= 1.0 - near;
	}
	vec2 q = mat2(vec2(cos(a), sin(a)), vec2(-sin(a), cos(a))) * VERTEX.xz;
	VERTEX = at + vec3(q * s, 0.0);
}

float some(float s, float k) {
	return fract(sin(s * 91.7 + k * 12.9898) * 43758.5453);
}

void fragment() {
	vec2 p = UV * 2.0 - 1.0; // y is up
	int kind = int(data.x + 0.5);
	float seed = data.z, age = data.w;
	vec3 c = col.rgb;
	float a = 0.0, light = 0.0;
	if (kind == 0) {
		// A tuft of cotton wool: a few balls, lit from the upper left. It is eaten away from its rim.
		float h = -1.0;
		vec3 n = vec3(0.0, 0.0, 1.0);
		for (int i = 0; i < 7; i++) {
			// Of very different sizes and in no order, or it would look like a flower.
			float w = seed * TAU + float(i) * 2.4 + some(seed, float(i) + 3.0) * 0.9;
			float big = some(seed, float(i) + 7.0);
			vec2 at = i == 6 ? vec2(0.12 * some(seed, 1.0), -0.1) : vec2(cos(w), sin(w)) * mix(0.62, 0.36, big);
			float r = i == 6 ? 0.5 : mix(0.2, 0.5, big);
			vec2 d = p - at;
			float q = r * r - dot(d, d);
			if (q > 0.0) {
				float z = sqrt(q) + (i == 6 ? 0.0 : 0.1);
				if (z > h) {
					h = z;
					n = vec3(d, sqrt(q)) / r;
				}
			}
		}
		float fluff = texture(noise_tex, UV * 0.33 + seed).g - 0.5;
		float gone = smoothstep(data.y, 1.0, age) * 0.78;
		float edge = h - gone + fluff * 0.22 * smoothstep(0.0, 0.3, gone + 0.12);
		a = smoothstep(0.0, 0.05 + fwidth(edge), edge) * step(0.0, h) * col.a;
		float lit = dot(normalize(n + vec3(fluff * 0.5)), normalize(vec3(-0.5, 0.72, 0.5)));
		c *= mix(vec3(0.30, 0.31, 0.40), vec3(1.0), smoothstep(-0.55, 0.65, lit)) * (1.0 + 0.25 * smoothstep(0.7, 1.0, lit));
	} else if (kind == 1) {
		float r = length(p);
		a = smoothstep(1.0, 0.1, r + (texture(noise_tex, UV * 0.23 + seed).g - 0.5) * 0.5 * data.y) * col.a;
		light = 1.0;
	} else if (kind == 2) {
		// Three layers of paper, each cut a little smaller.
		float y = (p.y + 1.0) * 0.5;
		float bend = sin(y * 4.0 - age * 9.0 + seed * 40.0) * 0.26 * y;
		float o = 9.0, m = 9.0, i = 9.0;
		for (int k = 0; k < 3; k++) {
			float s = k == 0 ? 1.0 : k == 1 ? 0.68 : 0.38;
			float v = clamp((y - 0.02) / s, 0.0, 1.0);
			float w = 0.66 * s * pow(sin(PI * pow(v, 0.62)), 0.85) * (v >= 1.0 ? 0.0 : 1.0);
			float e = (abs(p.x - bend * (0.6 + 0.4 * s)) - w);
			if (k == 0) o = e; else if (k == 1) m = e; else i = e;
		}
		float px = fwidth(p.x) * 1.2;
		a = smoothstep(px, -px, o) * col.a * (1.0 - smoothstep(0.9, 1.0, age));
		vec3 deep = c * vec3(1.0, 0.30, 0.05), mid = c * vec3(1.0, 0.56, 0.06), core = c * vec3(1.0, 0.88, 0.32);
		vec3 rim = mix(deep, core, 0.35);
		vec3 f = mix(rim, deep, smoothstep(0.0, -0.06, o));
		f = mix(f, mid * mix(0.72, 1.0, smoothstep(0.0, -0.09, m)), smoothstep(px, -px, m));
		c = mix(f, core, smoothstep(px, -px, i));
	} else if (kind == 3) {
		// The star of a comic: white, yellow, orange. It opens from the middle and is gone.
		float spikes = data.y;
		float t = atan(p.y, p.x) / TAU * spikes + 100.0;
		float k = floor(t), f = abs(fract(t) - 0.5) * 2.0;
		float tip = mix(some(seed, mod(k, spikes) + 1.0), 1.0, 0.55);
		float reach = mix(0.42, tip, pow(1.0 - f, 1.15));
		float r = length(p), px = fwidth(r) * 1.2;
		float hole = smoothstep(0.45, 1.0, age);
		a = smoothstep(px, -px, r - reach * 0.97) * smoothstep(-px, px, r - hole * reach) * col.a;
		float in_ = r / reach;
		c = mix(vec3(1.25, 1.2, 1.0), c, smoothstep(0.42, 0.50, in_));
		c = mix(c, col.rgb * vec3(1.0, 0.42, 0.10), smoothstep(0.70, 0.76, in_));
		c = mix(c, vec3(1.15), smoothstep(0.90, 0.93, in_));
	} else if (kind == 4) {
		vec2 q = abs(p);
		float d = sqrt(q.x) + sqrt(q.y);
		a = (smoothstep(1.0, 0.45, d) + 0.35 * smoothstep(0.5, 0.0, length(p))) * col.a * sin(min(age, 1.0) * PI);
		light = 1.0;
	} else if (kind == 5) {
		float cell = floor(data.y + 0.5);
		vec2 uv = (vec2(mod(cell, 4.0), floor(cell / 4.0)) + clamp(vec2(UV.x, 1.0 - UV.y), 0.01, 0.99)) / 4.0;
		vec4 t = textureLod(signs, uv, max(0.0, log2(max(fwidth(p.x), 1e-4) * 128.0) - 0.4));
		c = t.rgb * 1.12;
		a = t.a * col.a;
	} else if (kind == 6) {
		float t = atan(p.x, p.y) / TAU * 5.0 + 50.0;
		float f = abs(fract(t) - 0.5) * 2.0; // 1 at a tip
		float reach = mix(0.40, 0.96, pow(f, 1.25));
		float r = length(p), px = fwidth(r) * 1.2;
		a = smoothstep(px, -px, r - reach) * col.a;
		c *= 0.86 + 0.3 * step(fract(t), 0.5);
		c = mix(c, vec3(1.15), smoothstep(0.74, 0.80, r / reach));
	} else {
		float r = length(p), px = fwidth(r) * 1.2;
		float rim = smoothstep(0.55, 0.98, r);
		vec3 film = 0.6 + 0.4 * cos(vec3(0.0, 2.1, 4.2) + r * 5.0 + p.y * 3.0 + seed * 20.0);
		float shine = smoothstep(0.24, 0.12, length(p - vec2(-0.42, 0.45))) + 0.5 * smoothstep(0.12, 0.05, length(p - vec2(0.40, -0.45)));
		a = smoothstep(0.98, 0.98 - px * 2.0, r) * clamp(0.10 + 0.62 * rim + shine, 0.0, 1.0) * col.a;
		c = mix(c * mix(vec3(1.0), film, 0.55), vec3(1.25), clamp(shine, 0.0, 1.0));
	}
	ALBEDO = c * a;
	ALPHA = a * (1.0 - light);
}
