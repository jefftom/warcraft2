// What buildings, rocks, tools and tree trunks are made of. The mesh says by the alpha of its
// vertex color which stuff a face is; the pattern is laid on by the face's own direction.
// Kinds: stone wood thatch teamroof teamcloth plaster metal gold cloth leaf rock dirt glow slate bone
uniform sampler2DArray stuff_tex : filter_linear_mipmap_anisotropic, repeat_enable; // stone wood thatch tiles cloth plaster metal rock

const int LAYER[16] = int[](0, 1, 2, 3, 4, 5, 6, 6, 4, 5, 7, 5, 5, 3, 5, 5);
const float SCALE[16] = float[](0.85, 1.15, 1.1, 1.15, 1.2, 0.9, 1.3, 2.0, 1.2, 2.0, 0.42, 1.0, 1.0, 1.1, 1.6, 1.0);
const float ROUGH[16] = float[](1.0, 1.0, 1.0, 0.85, 1.0, 1.0, 0.75, 0.55, 1.0, 1.0, 1.0, 1.0, 1.0, 0.95, 0.7, 1.0);

struct Stuff {
	int kind;
	vec3 color;
	vec3 slope; // to be added to the normal, in the model's own space
	float rough;
	float metal;
};

Stuff stuff_at(vec3 p, vec4 vertex_color, vec3 flat_n, vec3 team) {
	Stuff s;
	s.kind = clamp(int(vertex_color.a * 16.0), 0, 15);
	vec3 n = flat_n;
	vec3 t = abs(n.y) > 0.93 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), n));
	vec3 b = abs(n.y) > 0.93 ? vec3(0.0, 0.0, 1.0) : -normalize(cross(n, t));
	vec2 uv = vec2(dot(p, t), dot(p, b)) * SCALE[s.kind];
	vec4 d = texture(stuff_tex, vec3(uv, float(LAYER[s.kind])));
	bool ours = s.kind == 3 || s.kind == 4;
	vec3 base = ours ? team * vertex_color.r : vertex_color.rgb;
	s.color = base * (ours ? mix(0.22, 1.25, d.r) : mix(0.42, 1.42, d.r));
	s.slope = (t * (d.g * 2.0 - 1.0) + b * (d.b * 2.0 - 1.0)) * (s.kind == 12 ? 0.0 : 0.9);
	s.rough = clamp(d.a * ROUGH[s.kind], 0.05, 1.0);
	s.metal = s.kind == 6 ? 0.75 : s.kind == 7 ? 0.9 : 0.0;
	return s;
}
