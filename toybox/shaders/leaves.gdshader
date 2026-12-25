shader_type spatial;
render_mode skip_vertex_transform, cull_disabled, diffuse_lambert_wrap, specular_schlick_ggx, depth_prepass_alpha;

global uniform float wind_time;
global uniform float season;
uniform sampler2D tex : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform float fir = 0.0;

varying vec3 tint;
varying float deep;
varying float top;
varying float seed;

void vertex() {
	vec3 root = MODEL_MATRIX[3].xyz;
	float sway = sin(wind_time * 1.1 + root.x * 0.7 + root.z * 0.5) * 0.6 + sin(wind_time * 2.3 + root.z * 1.3) * 0.4;
	float h = VERTEX.y;
	vec3 way = mat3(MODEL_MATRIX) * NORMAL;
	vec3 at = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	at.xz += vec2(0.8, 0.45) * sway * 0.022 * h * h * 0.5;
	at += normalize(NORMAL) * sin(wind_time * 3.0 + VERTEX.x * 9.0 + VERTEX.z * 7.0 + root.x) * 0.008;
	VERTEX = (VIEW_MATRIX * vec4(at, 1.0)).xyz;
	NORMAL = normalize((VIEW_MATRIX * vec4(mat3(MODEL_MATRIX) * NORMAL, 0.0)).xyz);
	float r = INSTANCE_CUSTOM.x;
	seed = r;
	top = normalize(way).y;
	tint = mix(vec3(0.62, 0.88, 0.66), vec3(1.12, 1.08, 0.66), r) * mix(1.0, 0.95, fir);
	deep = COLOR.r; // how far out in the crown: what lies inside gets less light
}

void fragment() {
	vec4 t = texture(tex, UV);
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	t.rgb *= 0.7;
#endif
	ALPHA = t.a;
	ALPHA_SCISSOR_THRESHOLD = 0.42;
	ALPHA_ANTIALIASING_EDGE = 0.3;
	ALPHA_TEXTURE_COORDINATE = UV * vec2(textureSize(tex, 0));
	vec3 c = t.rgb * tint * mix(1.25, 1.35, fir);
	if (season > 1.5) {
		// Rust and ochre, thin and thirsty.
		float lum = dot(c, vec3(0.3, 0.6, 0.1));
		c = lum * mix(mix(vec3(2.5, 1.15, 0.38), vec3(2.2, 1.7, 0.6), seed), vec3(1.5, 1.05, 0.6), fir);
	} else if (season > 0.5) {
		float snow = smoothstep(mix(0.2, 0.38, fir), mix(0.8, 1.0, fir), top + (t.g - 0.25) * 0.9) * smoothstep(0.25, 0.6, deep);
		c = mix(c * vec3(0.62, 0.75, 0.85), vec3(0.66, 0.74, 0.86), snow);
	}
	ALBEDO = c * mix(0.28, 1.08, deep);
	ROUGHNESS = 0.72;
	SPECULAR = 0.22;
	AO = mix(0.35, 1.0, deep);
	AO_LIGHT_AFFECT = 0.35;
	BACKLIGHT = c * 0.55 * deep;
	// Both sides are lit as the outside of the crown is.
	if (!FRONT_FACING) NORMAL = -NORMAL;
}
