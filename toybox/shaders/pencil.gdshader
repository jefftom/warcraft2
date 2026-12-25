// Pencils, crayons, pens and brushes that stand for trees, and their stubs. The mesh says which part
// of which pencil a point belongs to (view/Stock.cs); the color is drawn by lot for each.
// INSTANCE_CUSTOM: a number for each clump; z: 1 for stubs, which stand in the light.
shader_type spatial;
render_mode specular_schlick_ggx;

global uniform float season;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;

// Twelve colors for each season; the first eight are the common ones.
const vec3 BOX[36] = vec3[](
	vec3(0.15, 0.50, 0.25), vec3(0.20, 0.58, 0.27), vec3(0.38, 0.67, 0.25), vec3(0.11, 0.42, 0.28), vec3(0.27, 0.56, 0.21), vec3(0.52, 0.73, 0.27), vec3(0.10, 0.47, 0.37), vec3(0.17, 0.53, 0.31),
	vec3(0.94, 0.49, 0.17), vec3(0.10, 0.58, 0.61), vec3(0.96, 0.75, 0.20), vec3(0.95, 0.56, 0.22),
	vec3(0.18, 0.44, 0.44), vec3(0.42, 0.65, 0.76), vec3(0.78, 0.86, 0.91), vec3(0.14, 0.40, 0.36), vec3(0.30, 0.55, 0.66), vec3(0.20, 0.50, 0.42), vec3(0.62, 0.78, 0.86), vec3(0.17, 0.46, 0.50),
	vec3(0.92, 0.94, 0.96), vec3(0.60, 0.58, 0.80), vec3(0.88, 0.80, 0.55), vec3(0.35, 0.62, 0.60),
	vec3(0.55, 0.33, 0.17), vec3(0.71, 0.47, 0.20), vec3(0.42, 0.40, 0.18), vec3(0.62, 0.27, 0.16), vec3(0.49, 0.45, 0.22), vec3(0.80, 0.58, 0.26), vec3(0.36, 0.24, 0.17), vec3(0.58, 0.40, 0.22),
	vec3(0.88, 0.70, 0.36), vec3(0.32, 0.40, 0.30), vec3(0.85, 0.45, 0.18), vec3(0.50, 0.22, 0.20));

varying flat vec3 paint;
varying flat float number;
varying flat float stub;
varying vec3 local;

vec3 lin(vec3 c) {
	return c * c * (c * 0.305306 + 0.682171) + c * 0.012523;
}

float lot(float x) {
	return fract(sin(x * 91.17 + 3.1) * 4375.85);
}

void vertex() {
	number = COLOR.g * 8.0 + floor(INSTANCE_CUSTOM.x * 997.0) * 0.37;
	float k = lot(number);
	int at = k < 0.80 ? int(k * 10.0) : 8 + int((k - 0.80) * 19.9);
	paint = lin(BOX[at + int(season + 0.5) * 12]) * (0.9 + 0.2 * lot(number + 0.7));
	local = VERTEX;
	stub = INSTANCE_CUSTOM.z;
}

void fragment() {
	int part = int(COLOR.r * 8.0);
	vec3 c = paint;
	ROUGHNESS = 0.22;
	SPECULAR = 0.5;
	if (part == 0) {
		// Lacquer, with a band of gold below the point.
		float band = smoothstep(0.012, 0.0, abs(COLOR.b - 0.80) - 0.022) * step(lot(number + 0.3), 0.6);
		c = mix(c, vec3(0.75, 0.50, 0.14), band);
		METALLIC = band * 0.7;
	} else if (part == 1) {
		float grain = texture(noise_tex, vec2(UV.x * 1.7 + number, local.y * 0.16)).b, broad = texture(noise_tex, vec2(UV.x * 0.6, local.y * 0.3 + number)).g;
		c = vec3(0.76, 0.47, 0.22) * (0.72 + 0.36 * grain + 0.22 * broad);
		ROUGHNESS = 0.75;
		SPECULAR = 0.25;
	} else if (part == 2) {
		ROUGHNESS = 0.45;
		c *= 0.9;
	} else if (part == 3) {
		// The paper around a crayon, with two dark lines and a white field.
		float y = COLOR.b;
		c = mix(c * 1.1 + 0.02, c * 0.25, step(abs(abs(y - 0.5) - 0.40), 0.018));
		ROUGHNESS = 0.8;
		SPECULAR = 0.2;
	} else if (part == 4) {
		ROUGHNESS = 0.5;
		c *= 0.85;
	} else if (part == 5) {
		c = vec3(0.78, 0.74, 0.62) * (0.8 + 0.2 * step(0.3, fract(local.y * 14.0)));
		METALLIC = 0.9;
		ROUGHNESS = 0.3;
	} else if (part == 6) {
		c = mix(vec3(0.10, 0.06, 0.035), c, smoothstep(0.35, 0.6, COLOR.b)) * (0.8 + 0.4 * texture(noise_tex, vec2(UV.x * 4.0, local.y * 0.2)).b);
		ROUGHNESS = 0.6;
	} else if (part == 7) c = vec3(0.80, 0.80, 0.78);
	if (season > 0.5 && season < 1.5) {
		// Cotton wool has been pulled over some of them.
		vec3 n = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz;
		float lie = smoothstep(0.30, 0.45, n.y + texture(noise_tex, local.xz * 0.9 + number).g * 0.5 - 0.35) * step(lot(number + 0.9), 0.5);
		c = mix(c, vec3(0.80, 0.86, 0.94), lie);
		ROUGHNESS = mix(ROUGHNESS, 0.95, lie);
	}
	// Deep between them it is dark.
	float deep = max(smoothstep(-0.1, 1.05, local.y), stub);
	ALBEDO = c * mix(0.30, 1.0, deep);
	AO = mix(0.45, 1.0, deep);
	AO_LIGHT_AFFECT = 0.2;
}
