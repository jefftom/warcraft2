// Rocks, stumps, trunks, arrows: many copies of one mesh, made of the same stuff as the buildings.
shader_type spatial;

#include "stuff.gdshaderinc"
global uniform float season;
uniform vec3 plain_team : source_color = vec3(0.5);
varying vec3 local;
varying float seed;
varying vec3 way; // the normal in the model's own space
varying flat vec3 bx; // and how the model is turned: MODEL_MATRIX knows only of the whole swarm in fragment()
varying flat vec3 by;
varying flat vec3 bz;

void vertex() {
	local = VERTEX;
	seed = INSTANCE_CUSTOM.x;
	way = NORMAL;
	bx = normalize(MODEL_MATRIX[0].xyz);
	by = normalize(MODEL_MATRIX[1].xyz);
	bz = normalize(MODEL_MATRIX[2].xyz);
}

void fragment() {
	vec3 flat_n = normalize(cross(dFdy(local), dFdx(local)));
	vec3 n = normalize(way);
	if (dot(flat_n, n) < 0.0) flat_n = -flat_n;
	Stuff s = stuff_at(local + seed * 3.0, COLOR, flat_n, plain_team);
	float low = smoothstep(0.35, 0.0, local.y);
	ALBEDO = s.color * (1.0 - 0.4 * low) * (0.85 + 0.3 * seed);
	// Moss on what lies in the open.
	if (season > 0.5) {
		if (s.kind == 10 && season > 1.5) ALBEDO *= vec3(0.62, 0.47, 0.42);
		else if (season < 1.5 && (s.kind == 10 || s.kind == 1)) ALBEDO = mix(ALBEDO, vec3(0.62, 0.69, 0.80), smoothstep(0.45, 0.75, (mat3(bx, by, bz) * n).y + s.slope.x * 0.3) * step(0.12, local.y));
	} else if (s.kind == 10) ALBEDO = mix(ALBEDO, vec3(0.07, 0.10, 0.02), smoothstep(0.55, 0.95, n.y + s.slope.x * 0.6) * smoothstep(0.4, 0.7, s.rough) * 0.55 * step(0.3, seed));
	ROUGHNESS = s.rough;
	METALLIC = s.metal;
	SPECULAR = 0.35;
	NORMAL = normalize((VIEW_MATRIX * vec4(mat3(bx, by, bz) * normalize(n + s.slope), 0.0)).xyz);
}
