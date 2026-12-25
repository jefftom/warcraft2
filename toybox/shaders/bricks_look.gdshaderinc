// What bricks look like. Kinds: 0 plastic, 1 the team's color, 2 glows, 3 chrome, 4 gold, 5 rubber, 6 clear.
global uniform float season;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform bool rainbow = false;
instance uniform vec3 team : source_color = vec3(0.03, 0.16, 0.7);
instance uniform float glow = 1.0;

varying vec3 local;
varying flat vec3 paint;
varying flat vec2 self; // random number, kind
varying float light;

struct Coat {
	vec3 color;
	vec3 glow;
	float rough;
	float metal;
	float gloss;
};

void dress(vec3 v, vec4 color, vec4 middle, vec4 about) {
	local = v;
	light = color.a;
	self = vec2(about.r, floor(about.g * 255.0 / 16.0 + 0.01));
	paint = pow(color.rgb, vec3(2.2));
	if (self.y == 1.0) paint = team * pow(color.r / 0.8, 1.6);
	// No two bricks out of the box are quite the same.
	paint *= 1.0 + (self.x - 0.5) * 0.13;
	if (rainbow) {
		vec3 wave = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + wind_time * 0.12 + (middle.x + middle.y + middle.z) * 0.14 + self.x * 0.12));
		paint = mix(paint, wave * wave * 0.9 + 0.02, 0.85);
	}
}

Coat coat(float up) {
	Coat c;
	vec3 t = texture(noise_tex, local.xz * 0.9 + local.y * vec2(0.71, 0.53)).rgb;
	vec3 fine = texture(noise_tex, local.zx * 3.1 + local.y * vec2(1.9, 2.7) + self.x * 7.0).rgb;
	c.color = paint;
	c.glow = vec3(0.0);
	// Fingerprints and tiny scratches show in how it shines, not in its color.
	c.rough = 0.27 + 0.10 * (t.r - 0.5) + 0.16 * smoothstep(0.62, 0.9, fine.g);
	c.metal = 0.0;
	c.gloss = 0.55;
	if (self.y == 2.0) {
		c.glow = paint * 2.6 * glow * (0.88 + 0.12 * sin(wind_time * 5.0 + self.x * 30.0));
	} else if (self.y == 3.0) {
		c.metal = 0.85;
		c.rough = 0.2;
	} else if (self.y == 4.0) {
		c.metal = 0.7;
		c.rough = 0.24;
	} else if (self.y == 5.0) {
		c.rough = 0.62;
		c.gloss = 0.05;
	}
	if (season > 0.5 && season < 1.5 && self.y != 2.0) {
		// Cotton wool for snow: on whatever is flat and open to the sky.
		float lie = smoothstep(0.55, 0.85, up + (t.b - 0.5) * 0.5) * smoothstep(0.45, 0.75, light + (t.g - 0.5) * 0.4);
		c.color = mix(c.color, vec3(0.80, 0.85, 0.93), lie * 0.92);
		c.rough = mix(c.rough, 0.9, lie);
		c.gloss *= 1.0 - lie;
		c.metal *= 1.0 - lie;
	}
	c.color *= mix(vec3(0.42, 0.38, 0.42), vec3(1.0), light);
	return c;
}
