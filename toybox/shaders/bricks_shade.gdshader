// The simple shapes that throw a building's shadow. Nothing else of them is ever drawn.
shader_type spatial;
render_mode unshaded, cull_back;

#include "bricks.gdshaderinc"

void vertex() {
	float shown;
	vec3 n = vec3(0.0, 1.0, 0.0);
	with_brick(VERTEX, n, CUSTOM0, CUSTOM1, CUSTOM2, shown);
}
