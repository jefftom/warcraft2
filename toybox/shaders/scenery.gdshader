// Trees, stones, flowers and whatever else stands in the landscape of toy bricks: glossy plastic whose
// edges are rounded off here. UV and UV2: where on its side a point is, and how big that side is.
// COLOR: linear, with the stuff in alpha (Brickwork in view/Scenery.cs).
// INSTANCE_CUSTOM: a number for each, another, and 1 for things that make way where something is built.
shader_type spatial;
render_mode specular_schlick_ggx, diffuse_burley;

global uniform vec2 map_size;
global uniform sampler2D built_map : filter_linear, repeat_disable;
global uniform float wind_time;

varying vec4 paint;
varying flat float loose;
varying float up;
varying vec3 along;

void vertex() {
	loose = INSTANCE_CUSTOM.z;
	vec3 at = MODEL_MATRIX[3].xyz;
	if (loose > 0.5) VERTEX *= 1.0 - step(0.12, textureLod(built_map, at.xz / map_size, 0.0).r);
	else {
		// The wind goes through the woods.
		float a = wind_time * 0.9 + dot(at.xz, vec2(0.35, 0.22));
		VERTEX.xz += vec2(sin(a) + 0.4 * sin(a * 2.7 + 1.0), 0.6 * sin(a * 0.8 + 2.0)) * 0.009 * VERTEX.y * VERTEX.y;
	}
	paint = COLOR;
	paint.rgb *= 0.90 + 0.20 * INSTANCE_CUSTOM.x;
	up = VERTEX.y;
	along = abs(NORMAL.y) > 0.7 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), NORMAL));
	along = (MODELVIEW_MATRIX * vec4(along, 0.0)).xyz;
}

void fragment() {
	vec3 c = paint.rgb;
	int stuff = int(paint.a / 0.3);
	ROUGHNESS = 0.36;
	SPECULAR = 0.45;
	if (UV2.x > 0.0) {
		vec2 d = min(UV, UV2 - UV);
		float px = max(length(vec2(dFdx(UV.x), dFdy(UV.x))), length(vec2(dFdx(UV.y), dFdy(UV.y)))) + 0.0003;
		float line = 1.0 - smoothstep(0.002, 0.006 + px, min(d.x, d.y));
		c *= 1.0 - 0.45 * line / (1.0 + px * 40.0);
		vec2 bend = (1.0 - smoothstep(vec2(0.002), vec2(0.018), d)) * sign(UV - UV2 * 0.5) * (1.0 - smoothstep(0.006, 0.018, px)) * 0.6;
		vec3 x = normalize(along), y = cross(NORMAL, x);
		NORMAL = normalize(NORMAL + x * bend.x + y * bend.y);
	}
	if (stuff == 1) {
		// Clear plastic, like ice.
		float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.0);
		EMISSION = c * (0.18 + 0.35 * rim);
		c *= 0.6;
		ROUGHNESS = 0.06;
		SPECULAR = 0.7;
	} else if (stuff == 2) EMISSION = c * (1.6 + 0.5 * sin(wind_time * 1.7 + up * 9.0));
	else if (stuff == 3) {
		METALLIC = 0.85;
		ROUGHNESS = 0.3;
	}
	// Deep in the woods it is dark.
	float deep = loose > 0.5 ? smoothstep(-0.15, 0.12, up) : smoothstep(-0.2, 1.3, up);
	ALBEDO = c * mix(0.42, 1.0, deep);
	AO = mix(0.5, 1.0, deep);
	AO_LIGHT_AFFECT = 0.15;
	// Light comes through thin green plastic.
	BACKLIGHT = c * 0.18;
}
