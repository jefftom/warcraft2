// Whatever is strongly red in a figure's texture is cloth, and gets the team's color.
vec3 dye(vec3 lin, vec3 team_color) {
#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	lin = pow(max(lin, vec3(0.0)), vec3(2.2));
#endif
	vec3 c = pow(max(lin, vec3(0.0)), vec3(1.0 / 2.2));
	float much = clamp((c.r - 1.9 * max(c.g, c.b)) / (c.r * 0.25 + 0.004), 0.0, 1.0) * step(0.094, c.r);
	float gray = dot(c, vec3(0.3, 0.59, 0.11));
	c = max(mix(vec3(gray), c, 1.18), vec3(0.0));
	c = pow(c, vec3(2.2));
	float light = min(1.25, pow(max(lin.r, 0.0), 1.0 / 2.2) / 0.7);
	return mix(c, team_color * light * light, much);
}
