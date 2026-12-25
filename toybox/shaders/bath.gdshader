// Bath water in a paddling pool: clear and bright, with soap suds along the wall and adrift.
shader_type spatial;
render_mode depth_draw_never, specular_schlick_ggx;

global uniform vec2 map_size;
global uniform float wind_time;
global uniform float season;
global uniform sampler2D ground_map : filter_linear, repeat_disable;
uniform sampler2D waves : filter_linear_mipmap, repeat_enable; // slope, light on the bottom, height
uniform sampler2D suds : filter_linear_mipmap_anisotropic, repeat_enable; // slope of bubbles, how near their edge, a number for each
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform sampler2D screen : hint_screen_texture, filter_linear, repeat_disable;
uniform sampler2D depth_tex : hint_depth_texture, filter_nearest, repeat_disable;

varying vec3 world;

void vertex() {
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

float behind(vec2 uv, mat4 inv_p) {
	float d = texture(depth_tex, uv).r;
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	vec4 v = inv_p * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
#else
	vec4 v = inv_p * vec4(uv * 2.0 - 1.0, d, 1.0);
#endif
	return -v.z / v.w;
}

void fragment() {
	vec2 p = world.xz;
	float t = wind_time;
	vec2 a = texture(waves, p * 0.09 + vec2(0.010, 0.007) * t).rg;
	vec2 b = texture(waves, p.yx * 0.21 - vec2(0.011, -0.014) * t).rg;
	vec2 s = (a * 1.1 + b * 0.9 - 1.0) * 0.5;

	float shore = (texture(ground_map, p / map_size).a - 0.5) * -8.0; // out from the wall
	float here = -VERTEX.z;
	vec2 uv = SCREEN_UV + s * 0.035 * clamp(shore, 0.0, 1.0);
	float d = behind(uv, INV_PROJECTION_MATRIX) - here;
	if (d < 0.0) {
		uv = SCREEN_UV;
		d = behind(uv, INV_PROJECTION_MATRIX) - here;
	}
	vec3 thin = vec3(0.10, 0.50, 0.62), deep = vec3(0.015, 0.24, 0.50);
	float most = 0.62;
	if (season > 1.5) { thin = vec3(0.26, 0.42, 0.03); deep = vec3(0.08, 0.20, 0.015); most = 0.80; } // green slime
	else if (season > 0.5) { thin = vec3(0.28, 0.52, 0.66); deep = vec3(0.06, 0.24, 0.44); }
	float far = smoothstep(0.1, 3.0, shore);
	float murk = min(1.0 - exp(-max(d, 0.0) * 1.1), most);
	vec3 bed = textureLod(screen, uv, 0.0).rgb * mix(vec3(1.0), season > 1.5 ? vec3(0.75, 0.95, 0.40) : vec3(0.62, 0.95, 1.0), clamp(d * 0.9, 0.0, 1.0));
	vec3 body = mix(thin, deep, far);

	// Suds: thick along the wall in some places, and rafts that drift about.
	vec2 q = p + vec2(sin(t * 0.13 + p.y * 0.3), cos(t * 0.11 + p.x * 0.3)) * 0.10;
	float cloud = texture(noise_tex, q * 0.045 + t * 0.0009).g, puff = texture(noise_tex, q * 0.21 + 0.3).g;
	float much = smoothstep(1.5, 0.1, shore) * smoothstep(0.30, 0.62, cloud) * 0.95 + smoothstep(0.66, 0.80, cloud * 0.72 + puff * 0.30) * 0.85;
	much = clamp(much + (puff - 0.5) * 0.5 * step(0.02, much), 0.0, 1.0);
	vec4 u = texture(suds, q * 0.42), v = texture(suds, q.yx * 0.93 + 0.4);
	float big = step(1.0 - much * 0.92, u.a) * smoothstep(1.0, 0.94, u.b), small = step(1.0 - much * 1.25, v.a) * smoothstep(1.0, 0.92, v.b);
	float foam = max(big, small);
	vec4 e = big > 0.5 ? u : v.grba;
	vec2 dome = (e.rg - 0.5) * 2.0;
	float skin = smoothstep(0.35, 1.0, big > 0.5 ? u.b : v.b);
	// Seen from afar they are a white froth.
	float blur = smoothstep(0.02, 0.05, fwidth(p.x));
	foam = mix(foam, smoothstep(0.15, 0.9, much) * 0.9, blur);
	dome *= 1.0 - blur;

	vec3 sheen = 0.5 + 0.5 * cos(6.283 * (e.b * 0.9 + e.a * 3.0 + vec3(0.0, 0.33, 0.67)));
	vec3 froth = mix(vec3(0.80, 0.88, 0.93), vec3(0.97), skin) * mix(vec3(1.0), 0.75 + 0.5 * sheen, 0.35);
	if (season > 1.5) froth *= vec3(0.82, 0.95, 0.45);
	float cover = foam * mix(0.62, 0.95, max(skin, blur));

	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(vec3(s.x, 1.0, s.y) + vec3(dome.x, 0.0, dome.y) * 1.3 * foam), 0.0)).xyz);
	ALBEDO = mix(body * murk, froth * 0.85, cover);
	EMISSION = bed * (1.0 - murk) * (1.0 - cover);
	ROUGHNESS = mix(0.05, 0.12, foam);
	SPECULAR = 0.55;
	ALPHA = smoothstep(0.0, 0.05, d);
}
