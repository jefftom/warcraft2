shader_type spatial;
render_mode cull_back, specular_schlick_ggx;

#include "stuff.gdshaderinc"
global uniform float wind_time;
global uniform float season;
uniform sampler2D ao_tex : filter_linear_mipmap, repeat_disable, hint_default_white;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform bool tents = false; // the orcs' roofs are canvas, not tiles
instance uniform vec3 team : source_color = vec3(0.03, 0.16, 0.7);
instance uniform float cut = 100.0;   // nothing above this height has been built yet
instance uniform float glow = 1.0;
instance uniform float hurt = 0.0;
instance uniform float cloth = 0.0;   // flutters
instance uniform float ghost = 0.0;   // 1: may be placed here, 2: may not

varying vec3 local;

void vertex() {
	if (cloth > 0.5) {
		float free = clamp(length(VERTEX.xz) * 0.5, 0.0, 1.0);
		VERTEX.xz += vec2(sin(wind_time * 3.1 + VERTEX.y * 7.0 + VERTEX.x * 6.0), cos(wind_time * 2.7 + VERTEX.x * 8.0)) * 0.012 * free;
	}
	local = VERTEX;
}

void fragment() {
	if (local.y > cut) discard;
	vec3 flat_n = normalize(cross(dFdy(local), dFdx(local)));
	vec3 n = normalize((vec4(NORMAL, 0.0) * VIEW_MATRIX).xyz * mat3(MODEL_MATRIX));
	if (dot(flat_n, n) < 0.0) flat_n = -flat_n;
	vec4 vc = COLOR;
	if (tents && int(vc.a * 16.0) == 3) vc.a = 4.5 / 16.0;
	Stuff s = stuff_at(local, vc, flat_n, team);
	float ao = texture(ao_tex, UV).r;
	vec3 grime = texture(noise_tex, local.xz * 0.21 + local.y * 0.17).rgb;
	float foot = smoothstep(0.55, 0.0, local.y + (grime.g - 0.5) * 0.5);
	vec3 c = s.color * mix(0.82, 1.12, grime.r) * mix(1.0, 0.7, foot);
	c = mix(c, vec3(0.02, 0.017, 0.015), hurt * smoothstep(0.35, 0.75, grime.g + (hurt - 0.5) * 0.5));
	if (season > 0.5 && season < 1.5 && cloth < 0.5 && s.kind != 12) {
		// Snow stays on whatever is flat enough, but leaves the team's color to be seen.
		float lie = smoothstep(0.35, 0.8, n.y + (grime.b - 0.5) * 0.7) * smoothstep(0.35, 0.7, ao);
		c = mix(c, vec3(0.62, 0.69, 0.80), lie * (s.kind == 3 || s.kind == 4 ? 0.35 * step(0.52, grime.r) : 0.8));
	}
	ALBEDO = c * mix(0.62, 1.0, ao);
	ROUGHNESS = s.rough;
	METALLIC = s.metal;
	SPECULAR = 0.4;
	AO = ao;
	AO_LIGHT_AFFECT = 0.25;
	NORMAL = normalize((VIEW_MATRIX * MODEL_MATRIX * vec4(normalize(n + s.slope), 0.0)).xyz);
	if (s.kind == 12) {
		float flicker = 0.86 + 0.14 * sin(wind_time * 7.0 + local.x * 5.0 + MODEL_MATRIX[3].x) * sin(wind_time * 4.3 + local.z * 3.0);
		EMISSION = COLOR.rgb * 2.6 * glow * flicker;
	}
	if (ghost > 0.5) {
		vec3 g = ghost < 1.5 ? vec3(0.25, 0.9, 0.35) : vec3(1.0, 0.18, 0.12);
		EMISSION = g * 0.35;
		ALBEDO = mix(ALBEDO, g, 0.35);
		if (fract((FRAGCOORD.x + FRAGCOORD.y) * 0.25) < 0.35) discard;
	}
}
