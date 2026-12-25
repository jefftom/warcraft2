// What the bricks of a building look like: the plastic of plastic.gdshaderinc, with scratches, snow and all.
#include "plastic.gdshaderinc"
global uniform float season;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform bool rainbow = false;
instance uniform vec3 team : source_color = vec3(0.03, 0.16, 0.7);
instance uniform float glow = 1.0;

varying vec3 local;
varying flat vec4 paint;
varying flat vec2 self; // a random number, and the place in the rainbow
varying float light;
varying flat float cloth;

// For vertex(), before anything has moved.
#define DRESS local = VERTEX; light = COLOR.a; self = vec2(CUSTOM1.r, (CUSTOM0.x + CUSTOM0.y + CUSTOM0.z) * 0.14 + CUSTOM1.r * 0.12); paint = vec4(from_srgb(COLOR.rgb), CUSTOM1.g * 255.0 / 256.0); if (paint.a > 0.43 && paint.a < 0.5) { paint.a = 0.09; light = 1.0; cloth = 1.0; } else cloth = 0.0;

/// up: how much a face looks to the sky.
Plastic coat(float up) {
	vec3 t = texture(noise_tex, local.xz * 0.9 + local.y * vec2(0.71, 0.53)).rgb;
	vec3 fine = texture(noise_tex, local.zx * 3.1 + local.y * vec2(1.9, 2.7) + self.x * 7.0).rgb;
	Plastic p = plastic_at(paint, team, self.x, light);
	// Light comes through a flag.
	if (cloth > 0.5) {
		p.light = p.color * 0.42;
		p.coat = 0.0;
		p.rough = 0.7;
	}
	if (rainbow && p.kind != 2) {
		vec3 wave = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + wind_time * 0.12 + self.y));
		p.color = mix(p.color, (wave * wave * 0.9 + 0.02) * mix(0.4, 1.0, light), 0.85);
	}
	// Fingerprints and tiny scratches show in how it shines, not in its color.
	p.rough = clamp(p.rough + 0.10 * (t.r - 0.5) + 0.16 * smoothstep(0.62, 0.9, fine.g), 0.05, 1.0);
	p.light *= p.kind == 2 ? glow * (0.88 + 0.12 * sin(wind_time * 5.0 + self.x * 30.0)) : 1.0;
	if (season > 0.5 && season < 1.5 && p.kind != 2) {
		// Cotton wool for snow: on whatever is flat and open to the sky.
		float lie = smoothstep(0.55, 0.85, up + (t.b - 0.5) * 0.5) * smoothstep(0.45, 0.75, light + (t.g - 0.5) * 0.4);
		p.color = mix(p.color, vec3(0.80, 0.85, 0.93), lie * 0.92);
		p.rough = mix(p.rough, 0.9, lie);
		p.coat *= 1.0 - lie;
		p.metal *= 1.0 - lie;
	}
	return p;
}
