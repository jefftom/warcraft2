// Poses that lie ready in a picture: three pixels for each bone, one row for each moment.
uniform sampler2D poses : filter_nearest, repeat_disable;

mat4 pose_at(int row, int at) {
	return mat4(texelFetch(poses, ivec2(at, row), 0), texelFetch(poses, ivec2(at + 1, row), 0), texelFetch(poses, ivec2(at + 2, row), 0), vec4(0.0));
}

vec3 place(mat4 m, vec3 p) {
	return (vec4(p, 1.0) * m).xyz;
}

vec3 point(mat4 m, vec3 d) {
	return (vec4(d, 0.0) * m).xyz;
}
