// What small toys are made of. UV.x says which: 0 plastic, 1 gold, 2 glows, 3 rubber, 4 clear, 5 paper, 6 chrome,
// 7 transparent plastic with a light in it.
const float TOY_ROUGH[8] = float[](0.3, 0.22, 0.5, 0.62, 0.1, 0.8, 0.16, 0.06);
const float TOY_METAL[8] = float[](0.0, 0.75, 0.0, 0.0, 0.0, 0.0, 0.85, 0.0);
const float TOY_COAT[8] = float[](0.6, 0.4, 0.0, 0.1, 1.0, 0.0, 0.4, 1.0);
const float TOY_LIGHT[8] = float[](0.04, 0.22, 2.2, 0.05, 0.3, 0.12, 0.05, 1.0);

// How strongly a piece shines by itself. One looks through the thick middle of transparent plastic into
// its light; toward the rim it is deep and dark, and right at the rim it catches the light again.
float toy_light(int k, float facing) {
	if (k != 7) return TOY_LIGHT[k];
	float f = clamp(facing, 0.0, 1.0);
	return 0.35 + 1.5 * f * f + 0.9 * smoothstep(0.32, 0.0, f);
}
