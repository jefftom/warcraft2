// Head-and-shoulders portraits for story dialogue, painted on a canvas like
// the rest of the 2D art. All are laid out on a 160 by 160 board.

import { hash, team } from './sprite-kit.js';

const BOARD = 160;

const fill = (ctx, d, color) => {
  ctx.fillStyle = color;
  ctx.fill(typeof d === 'string' ? new Path2D(d) : d);
};

const stroke = (ctx, d, color, width = 1.5) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(typeof d === 'string' ? new Path2D(d) : d);
};

const blob = (ctx, x, y, rx, ry, color, turn = 0) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  ctx.fill();
};

// Paints inside a shape only.
const within = (ctx, d, paint) => {
  ctx.save();
  ctx.clip(typeof d === 'string' ? new Path2D(d) : d);
  paint();
  ctx.restore();
};

function backdrop(ctx, middle, edge) {
  const g = ctx.createRadialGradient(80, 66, 14, 80, 78, 112);
  g.addColorStop(0, middle);
  g.addColorStop(0.62, edge);
  g.addColorStop(1, '#0a0b0e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, BOARD, BOARD);
}

// The dark falls in over the shoulders too, so that every bust sits in the frame.
function vignette(ctx) {
  const g = ctx.createRadialGradient(80, 70, 62, 80, 78, 118);
  g.addColorStop(0, 'rgba(6,7,10,0)');
  g.addColorStop(1, 'rgba(6,7,10,0.78)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, BOARD, BOARD);
}

const OUTLINE = 'rgba(28,16,10,0.75)';

/** An eye at (x, y). `open` is how wide it is, `look` shifts the gaze. */
function eye(ctx, x, y, { iris, open = 1, w = 6.4, look = 0.8, lid = '#7d4f35', white = '#f4efe6', heavy = 0, slit = false }) {
  const h = 3.9 * open;
  const shape = new Path2D(`M${x - w} ${y + 0.6} Q${x - w * 0.3} ${y - h * 1.25} ${x + w} ${y - 0.4} Q${x + w * 0.2} ${y + h} ${x - w} ${y + 0.6}Z`);
  fill(ctx, shape, white);
  within(ctx, shape, () => {
    blob(ctx, x + look, y - 0.2, 3.1, 3.3, iris);
    blob(ctx, x + look, y - 0.2, 2.9, 3.1, 'rgba(0,0,0,0.18)');
    blob(ctx, x + look, y + 0.6, 2.2, 2.2, iris);
    if (slit) blob(ctx, x + look, y - 0.2, 0.9, 3.2, '#140c06');
    else blob(ctx, x + look, y - 0.2, 1.6, 1.7, '#140c06');
    ctx.fillStyle = 'rgba(30,14,8,0.35)';
    ctx.fillRect(x - w, y - h * 1.4, w * 2, h * (0.75 + heavy));
    blob(ctx, x + look - 1.1, y - 1.3, 0.9, 0.9, '#ffffff');
  });
  stroke(ctx, `M${x - w - 0.4} ${y + 0.8} Q${x - w * 0.3} ${y - h * 1.3} ${x + w + 0.6} ${y - 0.6}`, lid, 1.9);
  stroke(ctx, `M${x - w * 0.7} ${y + h * 0.55 + 1} Q${x} ${y + h + 1.4} ${x + w * 0.9} ${y + 1.2}`, 'rgba(90,45,25,0.35)', 0.9);
}

/** A brow from the outer end to the inner one, thick in the middle. */
function brow(ctx, x0, y0, x1, y1, bend, thick, color) {
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2 - bend;
  fill(ctx, `M${x0} ${y0} Q${mx} ${my - thick * 0.6} ${x1} ${y1 - thick * 0.5} L${x1} ${y1 + thick * 0.5} Q${mx} ${my + thick * 0.7} ${x0} ${y0}Z`, color);
}

// A human head, turned a little to the right. `w` is half its width at the
// cheeks, `jaw` half its width at the jaw.
function skull({ w = 24, top = 32, cheek = 68, jaw = 17, chin = 102, tip = 7 }) {
  return new Path2D(
    `M${80 - w} ${cheek - 8} C${80 - w - 1} ${top + 4} ${80 - w * 0.6} ${top} 80 ${top} C${80 + w * 0.6} ${top} ${80 + w + 1} ${top + 4} ${80 + w} ${cheek - 8}`
    + ` C${80 + w} ${cheek + 8} ${80 + jaw + 3} ${chin - 14} ${80 + jaw} ${chin - 9} C${80 + jaw - 3} ${chin - 3} ${80 + tip + 4} ${chin} ${80 + tip - 2} ${chin}`
    + ` L${80 - tip + 4} ${chin} C${80 - tip - 2} ${chin} ${80 - jaw + 3} ${chin - 3} ${80 - jaw} ${chin - 9} C${80 - jaw - 3} ${chin - 14} ${80 - w} ${cheek + 8} ${80 - w} ${cheek - 8}Z`,
  );
}

function flesh(ctx, head, tone, dark, light) {
  fill(ctx, head, tone);
  within(ctx, head, () => {
    // Light from the upper left; the far side of the face falls away.
    fill(ctx, 'M98 20 C94 48 104 66 97 84 C94 96 88 104 80 112 L130 112 L130 20Z', dark);
    blob(ctx, 67, 46, 13, 8, light, -0.3);
    blob(ctx, 65, 76, 6.5, 5, light, 0.2);
  });
}

function nose(ctx, { x = 82, top = 62, tip = 80, w = 5.5, dark, light, hook = 0 }) {
  fill(ctx, `M${x} ${top} C${x + 1.5 + hook} ${top + 8} ${x + 3 + hook} ${tip - 5} ${x + w} ${tip - 1.5} C${x + w} ${tip + 3} ${x + 1} ${tip + 3.4} ${x - 1} ${tip + 2.6} C${x + 2} ${tip - 6} ${x + 0.5} ${top + 10} ${x} ${top}Z`, dark);
  stroke(ctx, `M${x - 1.2 + hook * 0.6} ${top + 5} L${x - 0.4 + hook} ${tip - 5}`, light, 2.2);
  stroke(ctx, `M${x - w + 0.5} ${tip - 0.5} C${x - w - 0.5} ${tip + 3.4} ${x - 1} ${tip + 1.6} ${x} ${tip + 3.4} C${x + 1.6} ${tip + 3.4} ${x + w + 0.4} ${tip + 3.6} ${x + w} ${tip - 1.5}`, OUTLINE, 1.3);
}

// ---------------------------------------------------------------------------
// The people of the story

function thorne(ctx, tc) {
  backdrop(ctx, '#46566b', '#1c232e');
  // Cape over both shoulders.
  fill(ctx, 'M4 160 C8 124 28 112 54 108 L106 108 C134 112 152 126 156 160Z', tc.dark);
  fill(ctx, 'M4 160 C8 126 26 114 48 110 C40 126 38 142 40 160Z', tc.main);
  fill(ctx, 'M12 160 C15 138 22 126 32 119 C26 132 24 146 25 160Z', tc.light);
  fill(ctx, 'M156 160 C152 128 134 114 112 110 C122 128 124 144 122 160Z', tc.main);
  // Steel plate.
  fill(ctx, 'M40 160 C40 134 50 116 64 112 L96 112 C112 116 122 134 121 160Z', '#a9b1bc');
  fill(ctx, 'M84 112 L96 112 C112 116 122 134 121 160 L88 160Z', '#7a828e');
  fill(ctx, 'M50 160 C50 142 56 128 66 122 C60 136 60 148 61 160Z', '#dfe4ea');
  stroke(ctx, 'M80 124 L80 160', '#59606b', 2);
  fill(ctx, 'M66 160 C66 140 72 132 80 128 C88 132 94 140 94 160Z', tc.main);
  fill(ctx, 'M80 128 C88 132 94 140 94 160 L80 160Z', tc.dark);
  stroke(ctx, 'M70 154 C74 143 82 142 82 148 C82 152 77 151 77 148 M82 154 C86 150 89 150 91 153', '#ffffff', 2.2);
  // Pauldrons.
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(80, 0);
    ctx.scale(s, 1);
    fill(ctx, 'M34 134 C36 116 50 108 62 114 C74 120 78 134 76 148 C62 138 48 134 34 134Z', s < 0 ? '#c9d0d9' : '#8b939f');
    fill(ctx, 'M34 146 C46 144 62 148 75 158 L74 160 L36 160Z', s < 0 ? '#aeb6c1' : '#747c88');
    stroke(ctx, 'M34 134 C48 134 62 138 76 148', '#4c535e', 2);
    stroke(ctx, 'M40 122 C48 114 56 114 64 119', s < 0 ? '#ffffff' : '#c5ccd5', 2.4);
    for (const [x, y] of [[41, 129], [54, 131], [67, 137]]) blob(ctx, x, y, 1.8, 1.8, '#f0c84a');
    ctx.restore();
  }
  // Neck and gorget.
  fill(ctx, 'M60 86 L101 86 L104 118 L57 118Z', '#ab7552');
  fill(ctx, 'M56 107 C70 116 92 116 105 106 L108 118 C94 128 68 128 53 119Z', '#c9d0d9');
  fill(ctx, 'M84 114 C92 113 99 110 105 106 L108 118 C100 123 92 125 84 126Z', '#858d99');
  stroke(ctx, 'M56 107 C70 116 92 116 105 106', '#eef1f5', 1.8);
  blob(ctx, 80, 122, 4.6, 4.6, '#8a6a1c');
  blob(ctx, 80, 121.6, 3.6, 3.6, '#f0c84a');
  // Cropped hair behind the head.
  fill(ctx, 'M53.5 64 C48 36 62 21 82 21 C106 21 113 38 107.5 64 L102 70 L58 70Z', '#3b2f28');
  const head = skull({ w: 26, jaw: 22.5, chin: 104, tip: 12 });
  blob(ctx, 54, 71, 4.2, 7.8, '#cf966e');
  blob(ctx, 106.6, 71, 3.6, 7.2, '#a87250');
  flesh(ctx, head, '#dfa980', '#bb825b', '#f0c49e');
  stroke(ctx, head, OUTLINE, 1.6);
  // Years of weather.
  stroke(ctx, 'M66 53 C74 50 86 50 95 53 M69 47.5 C76 45.5 86 45.5 92 47.5', 'rgba(128,76,48,0.55)', 1.2);
  stroke(ctx, 'M57 73 L52.5 75 M57.5 76 L54 79 M103 73 L107 74.5 M103 76 L106 78.5', 'rgba(128,76,48,0.6)', 1);
  eye(ctx, 69, 68.4, { iris: '#6f9cc4', open: 0.78, heavy: 0.22 });
  eye(ctx, 93, 68.4, { iris: '#6f9cc4', open: 0.78, heavy: 0.22 });
  brow(ctx, 57.6, 62.6, 77, 64, 3, 5, '#4a3a30');
  brow(ctx, 104.4, 62, 86.6, 64, 3, 5, '#3b2e26');
  stroke(ctx, 'M80 62 L79.4 58.4 M84 62 L84.8 58.6', 'rgba(128,76,48,0.55)', 1.1);
  nose(ctx, { x: 81, top: 63, tip: 82, w: 7, dark: '#b67f59', light: '#f0c7a2' });
  // Old scar across the cheek.
  stroke(ctx, 'M59.4 74 L67.6 85', '#f3d0b8', 2);
  stroke(ctx, 'M60.6 73.4 L68.8 84.4', 'rgba(140,74,56,0.7)', 0.9);
  // A short, full beard, gone grey down the middle.
  const beard = new Path2D('M53.8 62 C53.4 76 54.6 90 60.6 99 C66 107.4 73 110.6 81.4 110.6 C90 110.6 97.4 107 102.4 98.4 C107 90 107.4 76 106.6 62'
    + ' C105 70 103.6 78 100.4 82.6 C96.6 87.6 90.6 84.6 82.6 86.2 C75 84.6 68.6 88 64 83 C59.6 78 57.6 70 53.8 62Z');
  fill(ctx, beard, '#59473a');
  within(ctx, beard, () => {
    fill(ctx, 'M92 80 C98 92 92 104 82 112 L112 112 L112 58Z', '#403229');
    fill(ctx, 'M73 97 C78 99.6 87 99.6 91.6 96.4 C92 104 87.6 110 81.6 111 C76 110 72.6 104 73 97Z', '#a79d92');
    fill(ctx, 'M86 98.8 C88 98.4 90 97.6 91.6 96.4 C92 104 87.6 110 83 111 C86 107 87 103 86 98.8Z', '#857a70');
    for (const d of ['M57 74 C58 84 61 92 66 99', 'M61 82 C63 90 67 97 71 103', 'M76.6 101 L78 108.6 M81.4 101.6 L81.6 109.6']) stroke(ctx, d, 'rgba(216,204,190,0.5)', 1.3);
    stroke(ctx, 'M104 74 C103 84 100 92 95 99 M99.6 84 C98 92 94.6 98 90.6 103', 'rgba(24,16,12,0.4)', 1.3);
  });
  stroke(ctx, 'M53.8 62 C53.4 76 54.6 90 60.6 99 C66 107.4 73 110.6 81.4 110.6 C90 110.6 97.4 107 102.4 98.4 C107 90 107.4 76 106.6 62', OUTLINE, 1.5);
  // The mouth, half smiling, under a mustache.
  fill(ctx, 'M71.6 92.4 C77 93.6 87 93.6 93.6 91 C91.6 97 76 98.6 71.6 92.4Z', '#b9705a');
  stroke(ctx, 'M71 92.2 C77 93.8 87 93.4 94.4 90.4', '#5f2c22', 1.9);
  fill(ctx, 'M82.4 85.4 C77 83.8 70 86.6 66.4 93.6 C71 93.8 78 92.4 82.4 90.2 C87 92.2 94 92.8 98.6 91.8 C95 85.4 88 83.6 82.4 85.4Z', '#6e5a4a');
  fill(ctx, 'M82.4 85.4 C88 83.6 95 85.4 98.6 91.8 C94 92.8 87 92.2 82.4 90.2Z', '#4c3c31');
  stroke(ctx, 'M69.6 91.6 C72 88.6 75.4 87 79 87 M95.4 90.2 C93 87.8 90 86.6 87 86.8', 'rgba(216,204,190,0.5)', 1.2);
  // Short hair brushed back, white at the temples.
  fill(ctx, 'M53.5 66 C50.6 46 55 28 73 22.4 C92 16 112.6 29 109.6 52 C109.6 58 108.6 63 107 67 C106 56 102 48.6 94.6 44 C85 46 71 45.4 64.4 42 C59 48 57 56 56.6 67Z', '#5a493d');
  fill(ctx, 'M94.6 44 C102 48.6 106 56 107 67 C108.6 63 109.6 58 109.6 52 C111.6 37 104 26 92 22 C98 29 98.4 37 94.6 44Z', '#3b2f28');
  fill(ctx, 'M53.5 67 C52.4 58 52.8 50 55.4 43 C58 46 59.4 47 60.6 47.4 C58 53 56.8 60 56.6 68Z', '#c4bdb4');
  fill(ctx, 'M107 68 C106.2 59 104.4 53 100.8 48.4 C104 47 106.6 46 109.2 46 C110.4 54 109.4 62 107 68Z', '#8d857d');
  for (const d of ['M66 41 C68 33 73 28 81 25.6', 'M72 43 C75 36 81 31.4 91 29', 'M80 44 C84 39 90 36 98 36']) stroke(ctx, d, '#8a7563', 1.7);
  stroke(ctx, 'M88 44.6 C92 42 97 41.4 101.6 43.6 M68 42.6 C71 36 76 31 85 29', 'rgba(26,18,14,0.5)', 1);
}

function wren(ctx, tc) {
  backdrop(ctx, '#4b5a5e', '#1b2427');
  // Tail of hair over the left shoulder.
  fill(ctx, 'M50 74 C38 92 34 114 40 138 C50 134 56 116 60 96Z', '#6b3a1e');
  fill(ctx, 'M50 78 C42 94 39 112 42 132 C47 120 50 104 56 92Z', '#96562e');
  // Long coat with turned-back collar.
  fill(ctx, 'M12 160 C16 130 36 116 60 112 L104 112 C128 117 146 132 150 160Z', '#2c3748');
  fill(ctx, 'M104 112 C128 117 146 132 150 160 L112 160 C112 140 108 124 104 112Z', '#1c2431');
  stroke(ctx, 'M26 160 C28 144 34 134 44 126', '#46566f', 2);
  // Shirt and neckcloth.
  fill(ctx, 'M64 112 L98 112 L92 160 L68 160Z', '#efe6d2');
  fill(ctx, 'M88 112 L98 112 L92 160 L84 160Z', '#cbbd9f');
  fill(ctx, 'M66 88 L95 88 L97 116 L64 116Z', '#bd8259');
  fill(ctx, 'M62 108 C70 118 88 118 98 107 L100 116 C92 126 70 127 60 118Z', tc.main);
  fill(ctx, 'M76 120 L86 120 L90 142 L80 136 L71 143Z', tc.main);
  fill(ctx, 'M81 120 L86 120 L90 142 L81 136Z', tc.dark);
  stroke(ctx, 'M62 108 C70 118 88 118 98 107', tc.light, 1.6);
  // Lapels show the lining.
  fill(ctx, 'M60 110 C48 118 42 128 46 144 L66 160 L70 160 C64 144 60 128 62 114Z', tc.main);
  fill(ctx, 'M60 110 C50 119 46 130 49 143 L58 150 C54 136 55 122 62 114Z', tc.light);
  fill(ctx, 'M102 110 C116 118 120 128 116 146 L98 160 L92 160 C98 144 102 128 100 114Z', tc.dark);
  for (const [x, y] of [[52, 150], [56, 158], [113, 150], [109, 158]]) blob(ctx, x, y, 2.2, 2.2, '#f0c84a');
  // Strap with a pistol tucked in it.
  fill(ctx, 'M28 128 L36 122 L104 160 L88 160Z', '#8a5a2c');
  stroke(ctx, 'M31 126 L96 160', '#b98046', 1.4);
  fill(ctx, 'M56 132 C52 122 62 116 69 122 L82 144 L73 150Z', '#4a2c16', 1);
  fill(ctx, 'M55 130 C53 122 60 117 66 120 L62 128Z', '#e0b04a');
  stroke(ctx, 'M66 124 L79 145', '#8a5a34', 2);
  // Hair around the face.
  fill(ctx, 'M54 78 C46 50 58 34 80 34 C104 34 112 52 106 80 C104 90 102 96 99 100 L98 60 L62 60 L62 98 C57 92 55 86 54 78Z', '#7a4424');
  const head = skull({ w: 23, jaw: 14, chin: 101, tip: 5, top: 36 });
  blob(ctx, 103.6, 73, 2.8, 6, '#b67a52');
  flesh(ctx, head, '#e6b088', '#c88a62', '#f6cda8');
  stroke(ctx, head, OUTLINE, 1.5);
  blob(ctx, 62, 82, 5, 3.4, 'rgba(214,110,84,0.28)');
  blob(ctx, 95, 82, 4.4, 3.2, 'rgba(190,90,66,0.26)');
  for (const [x, y] of [[60, 78], [64, 80], [68, 78.6], [63, 76], [89, 79], [93, 77.6], [96, 80], [91, 81.6], [79, 75], [83, 77]]) blob(ctx, x, y, 0.8, 0.7, 'rgba(150,80,48,0.7)');
  eye(ctx, 69.5, 70, { iris: '#8a6a2a', open: 1.12, w: 6.8, look: 1.2, lid: '#53301c' });
  eye(ctx, 92.5, 70, { iris: '#8a6a2a', open: 1.12, w: 6.4, look: 1.2, lid: '#53301c' });
  stroke(ctx, 'M62.6 70 L60.4 68 M99 69 L101 67.4', '#53301c', 1.3);
  // One brow up.
  brow(ctx, 60, 63.5, 76.5, 63, 3, 2.7, '#5d3219');
  brow(ctx, 101.5, 59.5, 86.5, 61.5, 4, 2.7, '#4d2814');
  nose(ctx, { x: 82, top: 66, tip: 82, w: 4.8, dark: '#c68a62', light: '#f9d8b8' });
  // A crooked grin.
  fill(ctx, 'M72 90.6 C78 92.4 86 91.6 94 86.4 C92 94 82 97 75 93.6Z', '#7c2f28');
  fill(ctx, 'M74.6 91.2 C80 92.6 86.6 91.6 92.6 88 C90 92 82 93.8 76 92.4Z', '#fbf6ea');
  stroke(ctx, 'M71 90 C78 92.4 87 91.4 95 85.6 L96.6 84.2', '#7c2f28', 1.6);
  stroke(ctx, 'M78 97 C82 98 86 97 88.6 95.4', 'rgba(140,70,50,0.6)', 1.3);
  stroke(ctx, 'M97 82.4 C98.8 84.4 98.6 86.4 97.4 88', 'rgba(140,70,50,0.6)', 1.1);
  // Loose strands and an earring.
  fill(ctx, 'M57 62 C52 74 54 90 59 100 C60 88 60 74 64 60Z', '#7a4424');
  stroke(ctx, 'M59 64 C56 76 57 88 60 96', '#a8653a', 1.5);
  stroke(ctx, 'M100 58 C105 68 105 82 101 94', '#5d3219', 3);
  ctx.strokeStyle = '#f0c84a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(103.6, 83, 3.4, 0, Math.PI * 2);
  ctx.stroke();
  // Tricorn.
  fill(ctx, 'M54 60 C58 49 100 47 107 57 C106 63 100 65 98 62 C88 55 72 56 62 64Z', 'rgba(40,18,8,0.42)');
  fill(ctx, 'M50 46 C52 24 66 14 82 14 C98 14 110 24 112 44Z', '#1d212b');
  fill(ctx, 'M56 40 C60 24 70 17 82 16 C74 22 68 32 67 42Z', '#39404f');
  fill(ctx, 'M22 44 C34 40 44 22 58 26 C70 34 92 34 104 24 C118 20 128 38 140 40 C132 52 112 57 98 56 C88 48 70 49 62 58 C48 58 32 54 22 44Z', '#262b37');
  fill(ctx, 'M22 44 C34 42 46 30 58 32 C72 40 92 40 104 31 C116 28 128 40 140 40 C132 52 112 57 98 56 C88 48 70 49 62 58 C48 58 32 54 22 44Z', '#353c4b');
  stroke(ctx, 'M22 44 C32 54 48 58 62 58 C70 49 88 48 98 56 C112 57 132 52 140 40', '#e6b844', 2.6);
  stroke(ctx, 'M23 43 C34 41 46 29 58 31 C72 39 92 39 104 30 C116 27 128 39 139 40', 'rgba(230,184,68,0.55)', 1.4);
  // Feather and cockade.
  fill(ctx, 'M50 40 C34 34 20 20 14 4 C32 4 50 16 56 36Z', tc.main);
  fill(ctx, 'M50 40 C38 28 26 16 14 4 C24 22 34 34 50 40Z', tc.light);
  for (let k = 0; k < 6; k++) stroke(ctx, `M${20 + k * 5.4} ${10 + k * 5} l${7 - k * 0.4} ${-1 + k * 0.5}`, tc.dark, 1);
  blob(ctx, 53, 39, 5.4, 5.4, tc.dark);
  blob(ctx, 53, 39, 4, 4, tc.main);
  blob(ctx, 53, 39, 1.9, 1.9, '#f0c84a');
}

// ---------------------------------------------------------------------------
// Orcs share the build of the face: heavy brow, wide jaw, tusks from below.

const GREEN = { tone: '#8fb84c', dark: '#6a9038', light: '#b6d873', line: 'rgba(34,48,14,0.8)' };

const ORC_HEAD = 'M54 66 C51 42 62 30 80 30 C99 30 110 42 107 66 C108 74 112 80 110 90 C108 102 96 110 81 110 C66 110 54 102 51 90 C49 80 53 74 54 66Z';

function orcEars(ctx, c, left = 0, right = 0) {
  fill(ctx, `M56 66 C44 56 32 54 ${20 + left} ${46 + left} C24 64 38 80 55 82Z`, c.tone);
  fill(ctx, `M53 68 C44 62 36 58 ${27 + left} ${53 + left} C32 64 42 74 53 77Z`, c.dark);
  fill(ctx, `M106 66 C116 57 128 55 ${140 - right} ${48 + right} C135 65 122 80 106 82Z`, c.dark);
  stroke(ctx, `M56 66 C44 56 32 54 ${20 + left} ${46 + left} C24 64 38 80 55 82`, c.line, 1.5);
  stroke(ctx, `M106 66 C116 57 128 55 ${140 - right} ${48 + right} C135 65 122 80 106 82`, c.line, 1.5);
}

function orcFlesh(ctx, c, head = ORC_HEAD) {
  fill(ctx, head, c.tone);
  within(ctx, head, () => {
    fill(ctx, 'M98 20 C94 48 106 66 100 84 C97 98 90 108 78 116 L140 116 L140 20Z', c.dark);
    blob(ctx, 68, 43, 12, 7, c.light, -0.3);
    blob(ctx, 63, 82, 7, 5, c.light, 0.3);
    blob(ctx, 74, 103, 9, 4, c.light, 0);
  });
  stroke(ctx, head, c.line, 1.8);
}

// Brow ridge over deep-set eyes; `angry` pulls it down in the middle.
function orcBrow(ctx, c, angry, hair) {
  fill(ctx, `M54 ${62 - angry * 0.6} C62 ${55 - angry * 0.4} 74 ${58 + angry * 0.7} 81 ${62 + angry} C88 ${58 + angry * 0.7} 100 ${55 - angry * 0.4} 107 ${61 - angry * 0.6} C106 ${68 - angry * 0.4} 92 66 ${83} ${68 + angry * 0.7} L79 ${68 + angry * 0.7} C70 66 56 ${69 - angry * 0.4} 54 ${62 - angry * 0.6}Z`, c.dark);
  stroke(ctx, `M56 ${60 - angry * 0.6} C63 ${55 - angry * 0.4} 73 ${57 + angry * 0.7} 80 ${61 + angry}`, c.light, 1.8);
  if (!hair) return;
  brow(ctx, 57, 61 - angry * 0.6, 76.5, 62 + angry * 0.8, 3 - angry * 0.2, 3.6, hair);
  brow(ctx, 104, 60.4 - angry * 0.6, 85.5, 62 + angry * 0.8, 3 - angry * 0.2, 3.6, hair);
}

function orcNose(ctx, c) {
  fill(ctx, 'M75 72 C77 68 85 68 87 72 C92 78 94 83 90 86 C86 88 76 88 72 86 C68 83 70 78 75 72Z', c.dark);
  fill(ctx, 'M76 73 C78 70 83 70 84 73 C86 79 84 83 80 84 C75 84 72 82 73 79Z', c.light);
  blob(ctx, 75.4, 84.6, 2.2, 1.6, 'rgba(26,34,10,0.85)');
  blob(ctx, 86.6, 84.6, 2.2, 1.6, 'rgba(26,34,10,0.85)');
}

function orcTusk(ctx, x, y, h, lean, w = 7) {
  const d = `M${x - w / 2} ${y} C${x - w / 2 - lean * 0.2} ${y - h * 0.5} ${x + lean * 0.4} ${y - h * 0.8} ${x + lean} ${y - h} C${x + w / 2 + lean * 0.8} ${y - h * 0.55} ${x + w / 2 + 0.6} ${y - h * 0.3} ${x + w / 2} ${y}Z`;
  fill(ctx, d, '#f3ead0');
  fill(ctx, `M${x + w * 0.1} ${y} C${x + w * 0.2} ${y - h * 0.5} ${x + lean * 0.8} ${y - h * 0.8} ${x + lean} ${y - h} C${x + w / 2 + lean * 0.8} ${y - h * 0.55} ${x + w / 2 + 0.6} ${y - h * 0.3} ${x + w / 2} ${y}Z`, '#cdbf95');
  stroke(ctx, d, 'rgba(70,50,20,0.7)', 1.1);
}

function orcNeck(ctx, c) {
  fill(ctx, 'M54 92 L108 92 C108 106 120 112 134 117 C150 123 157 138 158 164 L2 164 C3 138 10 123 26 117 C42 112 54 106 54 92Z', c.dark);
  fill(ctx, 'M56 104 C54 112 42 117 28 122 C14 127 7 140 6 164 L78 164 L78 116Z', c.tone);
  fill(ctx, 'M10 150 C12 136 20 127 32 124 C24 132 18 142 17 158Z', c.light);
  fill(ctx, 'M54 98 C66 116 96 116 108 98 L108 106 C98 122 64 122 53 107Z', 'rgba(24,34,8,0.45)');
  // Where the arms meet the chest.
  stroke(ctx, 'M28 164 C30 154 30 148 27 142 M133 164 C131 154 131 148 134 142', c.line, 1.5);
}

function gorra(ctx, tc) {
  const c = GREEN;
  backdrop(ctx, '#6b4a34', '#2a1a12');
  // Braids behind the shoulders.
  for (const [x0, d] of [[52, -1], [108, 1]]) {
    for (let k = 0; k < 8; k++) {
      const x = x0 + d * (4 + Math.sin(k * 0.5) * 6);
      blob(ctx, x, 78 + k * 11, 8.6 - k * 0.3, 7.4, '#5f2810', d * 0.4);
      blob(ctx, x - 1, 77 + k * 11, 6.6 - k * 0.3, 5.2, k % 2 ? '#a54e28' : '#8f4120', k % 2 ? 0.5 : -0.5);
    }
  }
  orcNeck(ctx, c);
  // Hide jerkin, laced.
  fill(ctx, 'M30 160 C32 142 44 132 58 130 L82 154 L104 130 C120 132 130 144 132 160Z', '#6b4a2c');
  fill(ctx, 'M104 130 C120 132 130 144 132 160 L92 160 L86 152Z', '#4c321c');
  stroke(ctx, 'M58 130 L82 154 L104 130', '#a87a49', 2.6);
  // Sash.
  fill(ctx, 'M108 122 C120 124 130 130 136 138 L62 160 L40 160Z', tc.main);
  fill(ctx, 'M124 128 L136 138 L62 160 L50 160Z', tc.dark);
  stroke(ctx, 'M108 123 L46 158', tc.light, 1.6);
  // Split oak pauldron with iron bands.
  fill(ctx, 'M2 160 C0 134 10 116 30 110 C46 108 56 118 57 134 C58 146 52 154 48 160Z', '#7a5230');
  fill(ctx, 'M8 140 C10 124 20 115 34 113 C26 120 20 132 20 150Z', '#b0824e');
  for (const d of ['M14 158 C14 138 22 122 36 114', 'M30 160 C28 142 34 126 44 118', 'M42 160 C42 146 46 134 53 126']) stroke(ctx, d, 'rgba(50,28,10,0.55)', 1.4);
  fill(ctx, 'M31 109 L36 124 L30 134 L38 146 L33 160 L42 160 L44 146 L37 134 L42 122 L36 109Z', '#24140a');
  for (const d of ['M3 138 C16 130 40 130 57 138', 'M2 154 C16 146 38 146 52 153']) {
    stroke(ctx, d, '#2f3238', 7);
    stroke(ctx, d, '#8d96a2', 4.6);
    stroke(ctx, d, '#cfd6de', 1);
  }
  for (const [x, y] of [[8, 135.6], [22, 132.4], [48, 135], [8, 151], [22, 148.4], [46, 151]]) blob(ctx, x, y, 1.8, 1.8, '#f0f3f6');
  // Crown of hair behind.
  fill(ctx, 'M52 66 C44 34 60 18 82 18 C104 18 118 36 109 66Z', '#6b2f14');
  orcEars(ctx, c);
  // Longer, leaner face than most.
  const head = 'M55 66 C52 42 63 30 80 30 C98 30 109 42 106 66 C107 74 109 80 107 89 C104 101 94 109 81 109 C68 109 57 101 54 89 C52 80 54 74 55 66Z';
  orcFlesh(ctx, c, head);
  // War paint.
  within(ctx, head, () => {
    fill(ctx, 'M52 73 L73 78 L72 83 L52 80Z', tc.main);
    fill(ctx, 'M110 73 L89 78 L90 83 L110 80Z', tc.main);
    fill(ctx, 'M54 84 L70 86 L69 89 L54 89Z', tc.main);
    fill(ctx, 'M108 84 L92 86 L93 89 L108 89Z', tc.dark);
    fill(ctx, 'M78 98 L84 98 L83 110 L79 110Z', tc.main);
  });
  eye(ctx, 68.5, 70, { iris: '#ffb02e', open: 0.98, w: 6.8, lid: '#26340c', white: '#fbeec2', slit: false, heavy: 0.1 });
  eye(ctx, 93, 70, { iris: '#ffb02e', open: 0.98, w: 6.6, lid: '#26340c', white: '#fbeec2', heavy: 0.1 });
  orcBrow(ctx, c, 4, '#7d3719');
  orcNose(ctx, c);
  stroke(ctx, 'M66 95 C73 91 89 91 97 95', '#2a3410', 2.4);
  stroke(ctx, 'M72 99.6 C78 101 86 101 91 99.4', 'rgba(40,54,16,0.55)', 1.3);
  orcTusk(ctx, 69.5, 97.6, 11.5, -1.5, 5.6);
  orcTusk(ctx, 93.5, 97.6, 11.5, 1.5, 5.6);
  // Hair drawn tight into braids along the skull, held by gold.
  fill(ctx, 'M53 62 C50 36 64 23 82 23 C100 23 113 38 108 62 C105 50 98 43 90 41 C84 44 76 44 71 41 C62 43 56 50 53 62Z', '#a54e28');
  fill(ctx, 'M90 41 C98 43 105 50 108 62 C113 40 101 25 86 23 C94 28 95 36 90 41Z', '#7d3719');
  for (const d of ['M71 41 C70 34 73 28 80 24', 'M81 43 C81 36 83 29 87 25', 'M62 45 C60 37 64 30 71 26', 'M55 54 C53 45 55 37 60 32', 'M92 41.6 C95 35 95 30 93 27', 'M101 48 C103 42 102 36 100 33']) stroke(ctx, d, '#5f2810', 1.8);
  for (const d of ['M66 43 C65 36 68 30 75 25', 'M76 42.6 C75 35 78 29 83 24.6', 'M58 49 C56 41 59 34 65 29']) stroke(ctx, d, '#cf7446', 1.6);
  for (const [x, y, t] of [[53, 72, 0.2], [109, 72, -0.2]]) {
    blob(ctx, x, y, 6, 4.4, '#8a6a1c', t);
    blob(ctx, x, y - 0.6, 5, 3.2, '#f0c84a', t);
  }
  // Scar through a brow, ring in an ear.
  stroke(ctx, 'M97 52 L101 78', '#d3e8a4', 2);
  stroke(ctx, 'M98.4 52 L102.4 78', 'rgba(50,66,20,0.6)', 0.9);
  ctx.strokeStyle = '#f0c84a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(32, 69, 4.4, 0, Math.PI * 2);
  ctx.stroke();
}

function mog(ctx, tc) {
  const c = { tone: '#8aa75c', dark: '#5d7a40', light: '#b3cb86', line: 'rgba(30,42,16,0.8)' };
  backdrop(ctx, '#33465e', '#141c28');
  // Light from the bottled storm at the right.
  const glow = ctx.createRadialGradient(140, 46, 2, 140, 46, 62);
  glow.addColorStop(0, 'rgba(120,205,255,0.75)');
  glow.addColorStop(0.35, 'rgba(70,150,240,0.3)');
  glow.addColorStop(1, 'rgba(40,90,190,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(60, 0, 100, 130);
  // Cloak of feathers.
  fill(ctx, 'M0 160 C2 128 22 112 48 106 L112 106 C138 112 154 128 158 160Z', '#29303a');
  const plume = (x, y, w, h, a, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    fill(ctx, `M0 0 C${-w} ${h * 0.3} ${-w} ${h * 0.75} 0 ${h} C${w} ${h * 0.75} ${w} ${h * 0.3} 0 0Z`, color);
    stroke(ctx, `M0 2 L0 ${h - 2}`, 'rgba(255,255,255,0.22)', 0.9);
    ctx.restore();
  };
  for (let r = 2; r >= 0; r--) {
    for (let k = 0; k < 8; k++) {
      const s = k < 4 ? -1 : 1;
      const i = k % 4;
      plume(80 + s * (34 + i * 13 + r * 5), 110 + i * 5 + r * 15, 6, 27, -s * (0.24 + i * 0.1), ['#5d6470', '#3a4450', '#7d7565', '#48525f'][(i + r) % 4]);
    }
  }
  // Shawl.
  fill(ctx, 'M22 130 C32 112 52 104 64 102 L100 102 C116 104 132 112 140 128 C122 138 108 146 100 160 L62 160 C54 146 40 138 22 130Z', tc.dark);
  fill(ctx, 'M22 130 C32 112 52 104 64 102 L80 160 L62 160 C54 146 40 138 22 130Z', tc.main);
  stroke(ctx, 'M28 131 C42 138 56 146 65 159 M135 129 C120 137 106 146 98 159', tc.light, 1.8);
  for (let k = 0; k < 7; k++) stroke(ctx, `M${24 + k * 6} ${131 + k * 3.6} l-1 8`, tc.light, 1.8);
  // Hood.
  fill(ctx, 'M80 6 C46 8 34 42 36 78 C38 98 46 110 58 118 L104 118 C116 110 124 96 125 78 C126 40 112 8 80 6Z', '#3a332a');
  fill(ctx, 'M80 6 C46 8 34 42 36 78 C38 98 46 110 58 118 C50 92 48 40 80 6Z', '#574d3f');
  fill(ctx, 'M80 20 C56 22 47 46 48 72 C49 92 56 104 66 110 L96 110 C106 104 112 92 113 72 C113 46 104 22 80 20Z', '#15110d');
  // Feathers tucked into its edge.
  plume(44, 44, 5.4, 34, 2.6, '#8fb7c9');
  plume(41, 54, 5, 30, 2.15, '#e9e6dc');
  plume(117, 40, 5, 30, -2.6, '#7d7565');
  // Face, long and lined.
  const head = 'M56 66 C54 48 64 38 81 38 C98 38 107 48 105 66 C107 78 106 90 98 98 L64 98 C54 90 54 78 56 66Z';
  orcFlesh(ctx, c, head);
  within(ctx, head, () => {
    fill(ctx, 'M102 40 C98 60 104 76 100 98 L116 98 L116 40Z', 'rgba(130,205,255,0.55)');
    fill(ctx, 'M54 36 L108 36 L108 52 C94 46 70 46 54 54Z', 'rgba(14,16,10,0.42)');
  });
  for (const d of ['M64 53 C72 50 88 50 98 53', 'M66 57.6 C73 55.4 87 55.4 96 57.6', 'M58 78 C60 82 62 85 66 87', 'M103 78 C101 82 99 85 95 87', 'M57 73 L53.6 75', 'M104 73 L107 75']) stroke(ctx, d, 'rgba(46,62,26,0.65)', 1.3);
  // One seeing eye, one gone white.
  eye(ctx, 69, 70, { iris: '#4f8fd0', open: 0.9, w: 6.2, lid: '#2c3a18', look: 1.6, heavy: 0.2 });
  eye(ctx, 93, 70, { iris: '#cfe6f6', open: 0.8, w: 6, lid: '#2c3a18', white: '#dfeaf0', look: 0.4 });
  blob(ctx, 93.4, 69.8, 2.6, 2.6, '#eaf6ff');
  // Bushy brows.
  for (const [x0, y0, x1, y1] of [[54, 60, 77, 65], [108, 58, 86, 65]]) {
    brow(ctx, x0, y0, x1, y1, 5, 7.6, '#d9d6cc');
    for (let k = 0; k < 5; k++) {
      const f = k / 4;
      const x = x0 + (x1 - x0) * f;
      const y = y0 + (y1 - y0) * f - Math.sin(Math.PI * f) * 5;
      stroke(ctx, `M${x} ${y + 3} l${(x0 < x1 ? -1 : 1) * 4} -5`, '#f6f4ee', 1.5);
    }
  }
  // Great hooked nose.
  fill(ctx, 'M77 66 C80 63 86 64 87 69 C92 78 97 88 91 93 C86 97 76 96 73 91 C70 86 76 78 77 66Z', c.dark);
  fill(ctx, 'M78 68 C80 66 83 67 84 71 C87 80 88 88 83 91 C78 92 74 90 75 86 C76 80 78 76 78 68Z', c.light);
  blob(ctx, 88, 93, 2.4, 1.6, 'rgba(26,34,10,0.8)');
  blob(ctx, 77, 80, 1.6, 1.5, c.dark);
  // The beard, down past the frame.
  fill(ctx, 'M56 86 C50 100 46 122 54 146 C58 154 60 160 60 164 L106 164 C108 156 114 146 114 130 C115 112 110 98 104 86 C98 92 92 96 82 96 C70 96 62 92 56 86Z', '#cfccc1');
  fill(ctx, 'M56 86 C50 100 46 122 54 146 C58 154 60 160 60 164 L78 164 C68 140 64 110 66 93Z', '#f3f1ea');
  fill(ctx, 'M104 86 C110 98 115 112 114 130 C114 146 108 156 106 164 L98 164 C104 140 104 112 98 92Z', 'rgba(120,180,226,0.65)');
  for (const d of ['M70 100 C66 120 70 144 76 164', 'M78 102 C76 122 80 144 84 164', 'M90 101 C92 120 90 142 92 164', 'M62 100 C57 116 58 134 64 152', 'M98 98 C104 114 104 134 100 154']) stroke(ctx, d, 'rgba(110,108,98,0.75)', 1.6);
  fill(ctx, 'M58 90 C66 88 74 91 82 95 C90 91 98 88 104 90 C100 100 90 103 82 99 C74 103 62 100 58 90Z', '#f6f4ee');
  stroke(ctx, 'M76 103 C80 105 86 105 90 103', '#3a2a20', 2.4);
  orcTusk(ctx, 71, 104, 12, -2, 5.6);
  orcTusk(ctx, 94, 104, 11, 2.4, 5.4);
  // Rings in the beard.
  for (const [x, y] of [[66, 138], [96, 140]]) {
    fill(ctx, `M${x - 6} ${y} h12 v7 h-12Z`, '#8a6a1c');
    fill(ctx, `M${x - 6} ${y} h12 v3 h-12Z`, '#f0c84a');
  }
  // Staff and bottle.
  stroke(ctx, 'M130 164 C128 130 134 110 130 90 C126 70 132 40 126 24 C124 14 134 8 142 16', '#2f1e10', 9);
  stroke(ctx, 'M130 164 C128 130 134 110 130 90 C126 70 132 40 126 24 C124 14 134 8 142 16', '#7a5634', 6);
  stroke(ctx, 'M128 150 C127 126 132 108 128 90 C125 72 130 42 125 26', '#a87c4c', 1.6);
  stroke(ctx, 'M142 16 L142 28', '#d3bd8a', 1.8);
  fill(ctx, 'M138 26 h8 v6 h-8Z', '#8a5a2c');
  fill(ctx, 'M138.6 32 h6.8 v5 C152 40 155 47 155 53 C155 62 149 67 142 67 C135 67 129 62 129 53 C129 47 132 40 138.6 37Z', '#2f7fd0');
  fill(ctx, 'M140 38 C134 42 132 48 132 53 C132 60 137 64 142 64 C148 64 152 60 152 53 C152 48 150 42 144 38Z', '#74c8ff');
  fill(ctx, 'M145 38 L136 53 L141 53 L137 64 L149 49 L143 49 L148 40Z', '#ffffff');
  stroke(ctx, 'M134 45 C132.6 48 132.4 52 133 55', 'rgba(255,255,255,0.85)', 1.8);
}

function regent(ctx) {
  backdrop(ctx, '#4a4757', '#1b1a24');
  // Iron-grey coat.
  fill(ctx, 'M14 160 C18 134 38 122 60 116 L102 116 C124 122 142 134 146 160Z', '#50565f');
  fill(ctx, 'M102 116 C124 122 142 134 146 160 L90 160 L88 126Z', '#383d46');
  stroke(ctx, 'M22 160 C26 142 38 130 54 124', '#7c838e', 2);
  stroke(ctx, 'M80 128 L80 160', '#23272e', 2.4);
  for (const y of [138, 150]) {
    blob(ctx, 87, y, 2.6, 2.6, '#23272e');
    blob(ctx, 86.6, y - 0.5, 2, 2, '#c9d0d9');
  }
  // Neck, white stock, tall stiff collar.
  fill(ctx, 'M66 90 L96 90 L98 120 L64 120Z', '#b7937e');
  fill(ctx, 'M62 108 C72 114 90 114 100 107 L98 126 L80 132 L64 126Z', '#ecebe6');
  stroke(ctx, 'M66 114 C74 118 88 118 97 113 M67 120 C75 124 87 124 96 119', '#b9b8b4', 1.4);
  fill(ctx, 'M56 88 C52 100 50 114 54 128 L79 138 C70 126 63 108 61 90Z', '#666d78');
  fill(ctx, 'M104 88 C109 100 111 114 107 128 L81 138 C91 126 97 108 100 90Z', '#3f454f');
  stroke(ctx, 'M56 88 C52 100 50 114 54 128 L79 138', '#949ca8', 1.8);
  stroke(ctx, 'M61 90 C63 108 70 126 79 138 M100 90 C97 108 91 126 81 138', '#262a31', 1.5);
  // Silver chain of office with a seal.
  const links = [];
  for (let k = 0; k <= 12; k++) {
    const t = k / 12;
    const x = 34 + 92 * t;
    links.push([x, 128 + Math.sin(Math.PI * t) * 24 + (t - 0.5) ** 2 * 10]);
  }
  links.forEach(([x, y], k) => {
    blob(ctx, x, y, 4.6, 4.2, '#2a2e36');
    blob(ctx, x, y - 0.4, 3.8, 3.4, '#cdd4dc');
    blob(ctx, x, y - 0.4, 1.7, 1.5, k % 2 ? '#5d6570' : '#7f3b48');
  });
  blob(ctx, 80, 155, 9, 9, '#2a2e36');
  blob(ctx, 80, 154.4, 7.8, 7.8, '#e3e8ed');
  blob(ctx, 80, 154.4, 5.6, 5.6, '#8a93a0');
  stroke(ctx, 'M75.6 156 C77 151 81 151.6 80.6 154 M78 158 C81 155.4 84 156 85 158', '#f7f9fb', 1.5);
  // Hair behind.
  fill(ctx, 'M57 74 C50 40 62 22 80 22 C99 22 110 40 104 74 L100 82 L61 82Z', '#6f737b');
  const head = skull({ w: 21.5, jaw: 13, chin: 105, tip: 4.6, top: 28, cheek: 70 });
  blob(ctx, 58, 72, 3, 7.5, '#c9a48c');
  blob(ctx, 102.6, 72, 2.6, 7, '#9d7a66');
  flesh(ctx, head, '#dcb9a0', '#b08d79', '#eed3bf');
  // Hollow cheeks and temples.
  within(ctx, head, () => {
    fill(ctx, 'M57 78 C64 82 68 88 68 96 L60 96Z', 'rgba(130,92,80,0.4)');
    fill(ctx, 'M104 78 C98 82 94 88 94 96 L102 96Z', 'rgba(96,66,60,0.4)');
  });
  stroke(ctx, head, OUTLINE, 1.5);
  stroke(ctx, 'M68 49 C75 47 87 47 93 49 M70 44 C76 42.4 86 42.4 91 44', 'rgba(130,96,82,0.5)', 1);
  stroke(ctx, 'M73 86 C69.6 89 68.6 93 69 96 M91 86 C94 89 94.8 92 94.6 95', 'rgba(120,80,68,0.7)', 1.3);
  stroke(ctx, 'M60 76 L57 78.4 M60.6 78.6 L58.4 81.4 M101 75.6 L103.6 77.6', 'rgba(120,80,68,0.55)', 0.9);
  // Pale eyes, half shut.
  eye(ctx, 70, 71, { iris: '#a9bccb', open: 0.62, w: 6, lid: '#6b4a40', heavy: 0.3, look: 1.4 });
  eye(ctx, 92, 71, { iris: '#a9bccb', open: 0.62, w: 5.8, lid: '#6b4a40', heavy: 0.3, look: 1.4 });
  stroke(ctx, 'M64 66.4 C68 64.4 73 64.8 76.4 67.6 M98 65.8 C94 64.4 90 64.8 86.6 67.4', 'rgba(110,74,62,0.7)', 1.2);
  brow(ctx, 60.6, 61, 76.6, 64, 3.2, 2.5, '#63676f');
  brow(ctx, 101, 57.6, 86, 63, 3.6, 2.5, '#565a62');
  nose(ctx, { x: 81, top: 64, tip: 85, w: 4.6, dark: '#b08b76', light: '#f1d8c6', hook: 1.6 });
  // Thin, cold smile.
  stroke(ctx, 'M71 94.6 C77 96.4 85 96 93.6 91.4', '#7a3f3a', 1.8);
  stroke(ctx, 'M93.6 91.4 L95.6 89.4 M71 94.6 L69.4 93.4', '#7a3f3a', 1.2);
  stroke(ctx, 'M76 99.4 C80 100.6 85 100.2 88.6 98.4', 'rgba(130,80,70,0.45)', 1.2);
  // Hair combed flat from a high forehead, and a trimmed beard line.
  fill(ctx, 'M57 72 C52 44 60 22 80 21 C100 21 110 42 103.6 72 C102.6 58 99 47 92 39 C84 35 76 35 69 40 C62 47 58.6 58 57 72Z', '#8a8f98');
  fill(ctx, 'M92 39 C99 47 102.6 58 103.6 72 C110 42 101 23 84 21 C92 26 94 32 92 39Z', '#5f646d');
  for (const d of ['M69 40 C68 32 73 26 80 24', 'M75 37 C76 30 80 26 86 25', 'M62 50 C60 40 63 32 69 27', 'M58.6 60 C56 48 58 38 62 32']) stroke(ctx, d, '#c3c8cf', 1.5);
  stroke(ctx, 'M88 37.4 C90 32 90 28 88 25 M97 45 C100 38 99 32 96 28', '#474b53', 1.3);
  fill(ctx, 'M78 101 C80 100 84 100 86 101 L84.6 107 C83 109 81 109 79.6 107Z', '#8a8f98');
  stroke(ctx, 'M72 91 C76 88.6 80 88.6 82 90.4 C84 88.6 89 88 93 89.6', '#8a8f98', 1.8);
}

// ---------------------------------------------------------------------------
// The rank and file

function peasant(ctx, tc) {
  backdrop(ctx, '#5f5a42', '#24221a');
  fill(ctx, 'M16 160 C20 132 40 118 62 114 L100 114 C122 118 140 132 144 160Z', '#a07c50');
  fill(ctx, 'M100 114 C122 118 140 132 144 160 L96 160 C100 144 102 128 100 114Z', '#7b5c38');
  stroke(ctx, 'M34 160 C36 146 40 138 48 130 M124 160 C124 146 120 138 114 130', '#6b4d2c', 2);
  fill(ctx, 'M50 140 h14 v13 h-14Z', '#8a6a40');
  stroke(ctx, 'M50 140 h14 v13 h-14Z M52 143 l3 -1 M58 143 l3 -1 M52 151 l3 -1 M58 151 l3 -1', '#5b4022', 1.2);
  fill(ctx, 'M65 90 L96 90 L98 118 L63 118Z', '#bd8259');
  // Neckerchief.
  fill(ctx, 'M58 108 C70 118 90 118 103 107 L107 120 C94 132 68 133 55 121Z', tc.main);
  fill(ctx, 'M76 124 L88 124 L94 146 L82 139 L71 148Z', tc.main);
  fill(ctx, 'M82 124 L88 124 L94 146 L82 139Z', tc.dark);
  stroke(ctx, 'M58 109 C70 118 90 118 103 108', tc.light, 1.8);
  // Shaggy hair, big ears.
  fill(ctx, 'M52 74 C48 48 58 36 80 36 C104 36 112 48 108 74 L104 84 L56 84Z', '#7a5228');
  blob(ctx, 53, 72, 5, 8, '#e0a57c');
  blob(ctx, 107, 72, 4.4, 7.6, '#b87c56');
  blob(ctx, 53.6, 72.6, 2.6, 5, '#b87c56');
  const head = skull({ w: 25, jaw: 19, chin: 103, tip: 9, top: 34 });
  flesh(ctx, head, '#e8b48b', '#c88e66', '#f6cfab');
  within(ctx, head, () => {
    // Stubble.
    fill(ctx, 'M55 84 C62 92 66 86 82 86 C98 86 100 92 106 82 L106 110 L55 110Z', 'rgba(110,84,62,0.34)');
    for (let k = 0; k < 60; k++) blob(ctx, 58 + hash(k * 5) * 46, 88 + hash(k * 11 + 3) * 15, 0.6, 0.7, 'rgba(84,56,34,0.55)');
  });
  stroke(ctx, head, OUTLINE, 1.6);
  blob(ctx, 62, 82, 6, 4, 'rgba(222,108,82,0.32)');
  blob(ctx, 97, 82, 5, 4, 'rgba(200,90,66,0.3)');
  eye(ctx, 69, 69, { iris: '#6a8a4a', open: 1.2, w: 6, look: 1 });
  eye(ctx, 93, 69, { iris: '#6a8a4a', open: 1.2, w: 5.8, look: 1 });
  // Brows raised in hope.
  brow(ctx, 60, 62, 76, 57.4, 2.6, 4, '#7a5228');
  brow(ctx, 102.6, 61.4, 87, 57.4, 2.6, 4, '#664220');
  // Round red nose.
  fill(ctx, 'M78 68 C80 66 84 66 85.4 69 C90 76 92 82 88 85.4 C84 88 76 87.6 74 84.4 C72 80 76 75 78 68Z', '#c98463');
  blob(ctx, 80.6, 80, 5, 4.4, '#e39a7a');
  blob(ctx, 79, 78, 1.8, 1.5, '#f8d2bc');
  // Gap-toothed smile.
  fill(ctx, 'M69 90.6 C77 94 88 93.6 96 89.4 C93 98.6 76 100 69 90.6Z', '#6e2a22');
  fill(ctx, 'M71.6 92 C78 94.4 87 94 93.6 91 L91.6 94.6 C86 97 78 97 73.6 94.6Z', '#f5ecd8');
  fill(ctx, 'M81 93.4 h4 v4 h-4Z', '#6e2a22');
  stroke(ctx, 'M67.6 89.4 C76 94 89 93.6 97.4 88.4', '#6e2a22', 1.6);
  // Fringe and straw hat.
  for (const d of ['M57 56 L60 68 L65 56 L69 64 L74 54Z', 'M86 54 L91 63 L95 55 L100 66 L104 55Z']) fill(ctx, d, '#8f6232');
  fill(ctx, 'M56 57 C64 63 98 63 106 56 L106 62 C96 68 66 68 56 63Z', 'rgba(60,30,12,0.35)');
  fill(ctx, 'M50 48 C50 22 64 12 81 12 C99 12 112 22 111 48Z', '#cfae58');
  fill(ctx, 'M94 14 C106 18 112 30 111 48 L92 48 C98 36 98 24 94 14Z', '#a5853a');
  fill(ctx, 'M22 52 C34 38 58 40 81 40 C106 40 128 37 139 50 C128 63 104 61 81 61 C56 61 34 64 22 52Z', '#e0c26e');
  fill(ctx, 'M22 52 C36 58 58 55 81 55 C106 55 126 57 139 50 C128 63 104 61 81 61 C56 61 34 64 22 52Z', '#b5943f');
  fill(ctx, 'M50 38 C62 44 100 44 112 37 L111.4 46 C100 51 62 51 50 47Z', tc.main);
  stroke(ctx, 'M50 39 C62 45 100 45 112 38', tc.light, 1.4);
  for (let k = 0; k < 13; k++) stroke(ctx, `M${30 + k * 8.4} ${49 + Math.abs(k - 6) * 0.3} l${(k - 6) * 0.9} 6`, 'rgba(120,88,24,0.6)', 1.2);
  for (let k = 0; k < 6; k++) stroke(ctx, `M${58 + k * 9} 36 C${60 + k * 8.4} 28 ${66 + k * 6} 20 ${74 + k * 3} 15`, 'rgba(120,88,24,0.45)', 1.2);
  stroke(ctx, 'M26 50 l-7 -4 M136 49 l8 -5 M33 57 l-6 4', '#e0c26e', 1.6);
}

function footman(ctx, tc) {
  backdrop(ctx, '#45586f', '#1a222d');
  fill(ctx, 'M12 160 C16 132 36 120 60 114 L102 114 C126 120 144 132 148 160Z', '#868e99');
  fill(ctx, 'M102 114 C126 120 144 132 148 160 L98 160Z', '#666d78');
  // Tabard.
  fill(ctx, 'M54 160 C54 140 58 126 66 118 L96 118 C104 126 108 140 108 160Z', tc.main);
  fill(ctx, 'M86 118 L96 118 C104 126 108 140 108 160 L88 160Z', tc.dark);
  fill(ctx, 'M77 124 L85 124 L85 160 L77 160Z', tc.light);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(80, 0);
    ctx.scale(s, 1);
    fill(ctx, 'M30 140 C32 120 46 114 58 120 C68 126 72 140 71 154 C58 144 44 140 30 140Z', s < 0 ? '#bcc4cd' : '#838b97');
    stroke(ctx, 'M30 140 C44 140 58 144 71 154', '#4c535e', 2);
    stroke(ctx, 'M37 128 C44 121 52 121 59 126', s < 0 ? '#f4f6f8' : '#b9c1cb', 2.2);
    ctx.restore();
  }
  // Mail hood.
  fill(ctx, 'M50 62 C48 96 50 116 58 128 C70 136 92 136 104 127 C112 114 114 94 111 62Z', '#6d747f');
  for (let r = 0; r < 9; r++) {
    for (let k = 0; k < 11; k++) {
      const x = 51 + k * 5.8 + (r % 2) * 2.9;
      const y = 70 + r * 6.6;
      if (x > 63 && x < 99 && y < 104) continue;
      if (x > 110 - Math.max(0, r - 6) * 4 || x < 51 + Math.max(0, r - 6) * 4) continue;
      stroke(ctx, `M${x - 2.4} ${y} a2.6 2.6 0 0 0 5.2 0`, x > 92 ? '#8b939f' : '#b3bbc6', 1.3);
    }
  }
  const head = skull({ w: 22, jaw: 17, chin: 103, tip: 8, top: 40 });
  flesh(ctx, head, '#e6b28a', '#c58d66', '#f5cda9');
  stroke(ctx, head, OUTLINE, 1.6);
  eye(ctx, 69.5, 71, { iris: '#4f7fb5', open: 0.95, w: 6, look: 1 });
  eye(ctx, 92.5, 71, { iris: '#4f7fb5', open: 0.95, w: 5.8, look: 1 });
  brow(ctx, 60.6, 63.6, 76.6, 66.4, 2.2, 3.4, '#6b4422');
  brow(ctx, 101.4, 63, 86, 66.4, 2.2, 3.4, '#573618');
  nose(ctx, { x: 81, top: 66, tip: 84, w: 5.4, dark: '#c48b64', light: '#f8d6b6' });
  stroke(ctx, 'M72 93.4 C78 91.8 86 91.8 92.4 93', '#8a463a', 2);
  stroke(ctx, 'M77 97.6 C81 98.6 85 98.4 88 97.4', 'rgba(140,76,56,0.55)', 1.3);
  stroke(ctx, 'M64 83 L68.6 88', 'rgba(160,80,64,0.8)', 1.3);
  // Helmet with a nose guard, and a plume.
  fill(ctx, 'M84 16 C76 4 58 -2 40 6 C30 12 24 24 26 38 C34 28 42 26 52 28 C64 26 76 22 84 16Z', tc.main);
  fill(ctx, 'M84 16 C70 12 54 12 42 18 C34 23 28 30 26 38 C34 28 42 26 52 28 C64 26 76 22 84 16Z', tc.dark);
  stroke(ctx, 'M78 11 C66 4 52 4 41 11 M70 8 C60 5 50 8 44 13', tc.light, 1.6);
  fill(ctx, 'M48 64 C44 32 58 15 81 15 C105 15 118 32 113 64 C104 58 92 56 81 56 C70 56 57 58 48 64Z', '#aeb6c1');
  fill(ctx, 'M96 18 C112 25 117 42 113 64 C107 60 100 58 94 57 C101 44 101 30 96 18Z', '#7a828e');
  fill(ctx, 'M57 52 C54 36 60 25 71 20 C65 30 63 40 64 52Z', '#eef1f5');
  fill(ctx, 'M46 66 C56 56 70 53 81 53 C93 53 106 56 115 65 L114 72 C105 64 94 61.6 85.6 61.4 L85 82 C83.6 84.4 79.4 84.4 78 82 L76.6 61.4 C67 61.6 56 65 47 73Z', '#8b939f');
  stroke(ctx, 'M46 66 C56 56 70 53 81 53 C93 53 106 56 115 65', '#e3e8ed', 1.8);
  stroke(ctx, 'M79 61 L79.6 81', '#c5ccd5', 1.8);
  stroke(ctx, 'M47 73 C56 65 67 61.6 76.6 61.4 L78 82 C79.4 84.4 83.6 84.4 85 82 L85.6 61.4 C94 61.6 105 64 114 72', '#3d434d', 1.3);
  stroke(ctx, 'M81 15 L81 53', '#606874', 3);
  for (const [x, y] of [[54, 62.6], [66, 58], [81, 57], [96, 58], [107.6, 62]]) blob(ctx, x, y, 1.7, 1.7, '#f0c84a');
}

function peon(ctx, tc) {
  const c = GREEN;
  backdrop(ctx, '#5f5236', '#241e14');
  orcEars(ctx, c, -4, -2);
  orcNeck(ctx, c);
  // Strap and rough hide.
  fill(ctx, 'M30 124 L46 118 L112 160 L82 160Z', '#6b4a2a');
  stroke(ctx, 'M34 126 L92 160', '#a07848', 1.6);
  for (const [x, y] of [[52, 131], [68, 141], [84, 151]]) blob(ctx, x, y, 2, 2, '#d9cda8');
  orcFlesh(ctx, c);
  // Wide, trusting eyes.
  eye(ctx, 68, 69, { iris: '#c98a2a', open: 1.35, w: 7, lid: '#26340c', white: '#fdf6dc', look: 1.6 });
  eye(ctx, 94, 68.4, { iris: '#c98a2a', open: 1.15, w: 6.6, lid: '#26340c', white: '#fdf6dc', look: 0.2 });
  fill(ctx, 'M54 60 C62 52 74 54 80 59 C74 59 62 59 56 66Z', c.dark);
  fill(ctx, 'M107 58 C100 51 88 53 83 59 C90 58 100 58 106 64Z', '#587a2e');
  orcNose(ctx, c);
  // Big silly grin with tusks.
  fill(ctx, 'M61 93 C70 97 92 97 102 91.6 C99 105 86 107 79 106 C70 105.6 63 101 61 93Z', '#4a1a16');
  fill(ctx, 'M72 101 C77 98.6 87 98.6 92 101 C88 105.6 76 106 72 101Z', '#c4574c');
  fill(ctx, 'M72 96 h6 v3.6 h-6Z', '#f3ead0');
  fill(ctx, 'M85 96 h5.4 v3 h-5.4Z', '#f3ead0');
  stroke(ctx, 'M59 91.6 C70 97 92 97 104 90', '#2a3410', 2.2);
  stroke(ctx, 'M59 91.6 C57.6 90 57.4 88.4 57.8 87 M104 90 C105.4 88.4 105.6 87 105.2 85.6', c.line, 1.4);
  orcTusk(ctx, 66.5, 101, 14, -2.4, 7.4);
  orcTusk(ctx, 97, 100.4, 11, 2, 7);
  // Headband knotted at the side.
  fill(ctx, 'M52 52 C40 46 26 48 16 58 C26 58 32 60 36 64 C32 68 28 76 28 84 C36 74 46 66 55 62Z', tc.dark);
  fill(ctx, 'M52 52 C40 46 26 48 16 58 C28 55 42 56 54 60Z', tc.main);
  fill(ctx, 'M53 47 C62 37 100 36 108 46 L108 58 C98 49 64 49 53 60Z', tc.main);
  fill(ctx, 'M94 39 C102 41 106 43 108 46 L108 58 C104 54 99 52 94 51Z', tc.dark);
  stroke(ctx, 'M54 49 C64 40 98 39 107 48', tc.light, 1.6);
  blob(ctx, 53, 54, 5, 6, tc.main);
  // Three hairs.
  stroke(ctx, 'M76 32 C73 24 69 20 64 18 M81 31 C81 22 80 16 77 11 M87 32 C89 25 93 20 98 18', '#2a2f12', 2.4);
  // A smear of soot.
  blob(ctx, 62, 88, 5, 2.6, 'rgba(40,36,20,0.3)', 0.4);
}

function grunt(ctx, tc) {
  const c = { tone: '#86ae46', dark: '#5f8431', light: '#add069', line: 'rgba(28,40,10,0.85)' };
  backdrop(ctx, '#6e3f30', '#2a1712');
  orcNeck(ctx, c);
  fill(ctx, 'M22 160 C24 140 40 130 58 128 L104 128 C122 130 136 140 138 160Z', '#5f4527');
  fill(ctx, 'M104 128 C122 130 136 140 138 160 L96 160Z', '#442f1a');
  fill(ctx, 'M58 126 C70 136 92 136 104 126 L108 134 C94 146 66 146 53 135Z', '#8a6640');
  for (let k = 0; k < 7; k++) stroke(ctx, `M${58 + k * 7.6} ${132 + Math.sin((k / 6) * Math.PI) * 6} l1.6 6`, '#d9cda8', 2);
  // Spiked pauldrons.
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(80, 0);
    ctx.scale(s, 1);
    for (const [x, y, dx] of [[40, 122, 0], [54, 120, 5], [67, 130, 10]]) fill(ctx, `M${x - 5} ${y + 4} L${x + dx} ${y - 19} L${x + 6} ${y + 6}Z`, s < 0 ? '#e3e8ed' : '#aab2bd');
    fill(ctx, 'M26 144 C28 124 44 114 58 120 C72 126 80 142 78 160 L30 160Z', s < 0 ? tc.main : tc.dark);
    fill(ctx, 'M32 138 C34 126 46 119 57 123 C50 128 42 136 40 150Z', s < 0 ? tc.light : tc.main);
    stroke(ctx, 'M28 151 C44 142 62 144 78 154', '#2f3238', 5);
    stroke(ctx, 'M28 151 C44 142 62 144 78 154', '#8d96a2', 3);
    ctx.restore();
  }
  orcEars(ctx, c, 6, 6);
  orcFlesh(ctx, c);
  eye(ctx, 68, 71, { iris: '#e0481e', open: 0.86, w: 6.8, lid: '#1e2a08', white: '#f8e6b4', look: 1 });
  eye(ctx, 93.4, 71, { iris: '#e0481e', open: 0.86, w: 6.6, lid: '#1e2a08', white: '#f8e6b4', look: 1 });
  orcBrow(ctx, c, 6, null);
  orcNose(ctx, c);
  stroke(ctx, 'M76 70 L74 75 M87 70 L89 75', c.line, 1.3);
  // Bared teeth.
  fill(ctx, 'M61 97 C70 90.6 92 90.6 101 97 C98 105 90 106 81 106 C72 106 64 105 61 97Z', '#3a1210');
  for (let k = 0; k < 5; k++) fill(ctx, `M${73 + k * 3.8} 93.4 h3.2 l-0.4 5 h-2.4Z`, '#efe5c6');
  for (let k = 0; k < 5; k++) fill(ctx, `M${73 + k * 3.8} 105 h3.2 l-0.6 -4.6 h-2Z`, '#ded1aa');
  stroke(ctx, 'M60 98 C70 89.6 92 89.6 102 98', '#1e2a08', 2.4);
  orcTusk(ctx, 66, 104, 17, -2.6, 7.6);
  orcTusk(ctx, 97, 104, 17, 2.6, 7.6);
  stroke(ctx, 'M103 76 L96 92', '#cfe49c', 2);
  stroke(ctx, 'M59 82 C57 86 57 90 58.6 93', c.line, 1.3);
  // Horned helmet.
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(81, 0);
    ctx.scale(s, 1);
    fill(ctx, 'M24 40 C38 40 52 32 54 8 C64 24 62 48 30 56Z', '#efe5c9');
    fill(ctx, 'M30 56 C62 48 64 24 54 8 C58 28 48 44 26 48Z', '#c2b184');
    stroke(ctx, 'M24 40 C38 40 52 32 54 8 C64 24 62 48 30 56', 'rgba(70,50,20,0.75)', 1.4);
    stroke(ctx, 'M36 38 L40 52 M43 34 L49 46 M48.6 28 L55 37', 'rgba(110,86,44,0.6)', 1.4);
    ctx.restore();
  }
  fill(ctx, 'M51 60 C46 32 60 18 81 18 C102 18 116 32 110 60 C100 54 90 53 81 53 C71 53 60 54 51 60Z', '#5f646c');
  fill(ctx, 'M94 21 C108 27 115 40 110 60 C105 57 98 55 92 54 C98 44 98 32 94 21Z', '#43474e');
  fill(ctx, 'M59 46 C58 34 63 27 71 23 C67 31 66 39 67 47Z', '#98a0aa');
  fill(ctx, 'M48 60 C58 50 70 47.6 81 47.6 C92 47.6 104 50 113 59 L111 68 C102 60 90 60 85 64 L81 74 L77 64 C70 60 59 60 50 69Z', '#3b3f46');
  stroke(ctx, 'M48 60 C58 50 70 47.6 81 47.6 C92 47.6 104 50 113 59', '#8d96a2', 1.8);
  for (const [x, y] of [[56, 58], [67, 54], [95, 54], [106, 57.4]]) blob(ctx, x, y, 1.9, 1.9, '#cfd6de');
  fill(ctx, 'M77 20 L81 2 L85 20Z', '#cfd6de');
  fill(ctx, 'M81 2 L85 20 L81 20Z', '#8d96a2');
}

// ---------------------------------------------------------------------------
// Elves: narrow faces, big slanted eyes, and ears that get in everywhere first.

const BROWN = { tone: '#ad774d', dark: '#855536', light: '#cb9767', line: 'rgba(40,20,10,0.8)', lip: '#8e4a3e' };
const TAN = { tone: '#d9a476', dark: '#b27c52', light: '#efc398', line: OUTLINE, lip: '#b4584a' };
const PALE = { tone: '#f1cbaa', dark: '#d19f7b', light: '#fde2c8', line: OUTLINE, lip: '#c2665a' };

// Both ears, `len` long from the middle of the face and with their tips at `tip`.
function elfEars(ctx, c, { len = 62, tip = 45 } = {}) {
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(80, 0);
    ctx.scale(s, 1);
    const ear = new Path2D(`M18 63 C30 60 46 54 ${len} ${tip} C${len - 8} ${tip + 20} 42 82 20 86Z`);
    fill(ctx, ear, s < 0 ? c.tone : c.dark);
    within(ctx, ear, () => {
      fill(ctx, `M24 69 C36 66 48 60 ${len - 7} ${tip + 5} C${len - 14} ${tip + 20} 38 77 24 80Z`, s < 0 ? c.dark : 'rgba(60,26,14,0.42)');
      stroke(ctx, `M20 65 C32 62 46 56 ${len - 2} ${tip + 1}`, s < 0 ? c.light : c.tone, 2.4);
    });
    stroke(ctx, ear, c.line, 1.5);
    ctx.restore();
  }
}

// Almond eyes with lashes that sweep up at the outer ends.
function elfEyes(ctx, y, { iris, open = 1.15, heavy = 0, look = 1, lid = '#4a2a1a' }) {
  for (const s of [-1, 1]) {
    const x = 81 + s * 11.8;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(s * -0.13);
    ctx.translate(-x, -y);
    eye(ctx, x, y, { iris, open, heavy, w: 7, look, lid });
    stroke(ctx, `M${x + s * 5.6} ${y - 1.2} L${x + s * 9.4} ${y - 3.6}`, lid, 1.7);
    ctx.restore();
  }
}

// Closed lips from (x0, y0) to (x1, y1); `sag` pulls their middle down (a smile) or up.
function lips(ctx, x0, y0, x1, y1, sag, c) {
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2 + sag;
  fill(ctx, `M${x0} ${y0} C${mx - 5} ${my - 4.6} ${mx - 2} ${my - 4} ${mx} ${my - 2.8} C${mx + 2} ${my - 4} ${mx + 5} ${my - 4.6} ${x1} ${y1} Q${mx} ${my + 7} ${x0} ${y0}Z`, c.lip);
  stroke(ctx, `M${mx - 4} ${my + 2.4} Q${mx} ${my + 3.6} ${mx + 3} ${my + 2.2}`, 'rgba(255,226,206,0.5)', 1.3);
  stroke(ctx, `M${x0 - 1} ${y0} Q${mx} ${my + sag * 0.9} ${x1 + 1} ${y1}`, 'rgba(70,24,18,0.85)', 1.5);
}

const freckled = (ctx, y, color) => {
  for (const [x, dy] of [[61, 0], [65, 2], [69, 0.6], [64, -1.8], [90, 1], [94, -0.4], [97, 2], [92, 3.6], [78, -3], [84, -2.4], [67, 4]]) blob(ctx, x, y + dy, 0.85, 0.75, color);
};

// A leaf from its stem to its tip, with a rib; `w` is how far it bulges.
function leafy(ctx, x0, y0, x1, y1, w, light, dark, rib) {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = (-(y1 - y0) / l) * w * 2;
  const ny = ((x1 - x0) / l) * w * 2;
  const mx = x0 + (x1 - x0) * 0.42;
  const my = y0 + (y1 - y0) * 0.42;
  fill(ctx, `M${x0} ${y0} Q${mx + nx} ${my + ny} ${x1} ${y1} Q${mx - nx} ${my - ny} ${x0} ${y0}Z`, dark);
  fill(ctx, `M${x0} ${y0} Q${mx + nx} ${my + ny} ${x1} ${y1}Z`, light);
  if (rib) stroke(ctx, `M${x0} ${y0} L${x0 + (x1 - x0) * 0.9} ${y0 + (y1 - y0) * 0.9}`, rib, 1.2);
}

function flower(ctx, x, y, r, color, heart) {
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k / 5) * Math.PI * 2;
    blob(ctx, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.52, r * 0.52, k > 0 && k < 3 ? color[1] : color[0]);
  }
  blob(ctx, x, y, r * 0.32, r * 0.32, heart);
}

function ilsabet(ctx, tc) {
  backdrop(ctx, '#55706a', '#182521');
  // A cloak with a high collar, and hair that has not been cut in a century.
  fill(ctx, 'M0 160 C4 130 18 116 40 108 L34 88 C46 92 54 100 60 110 L102 110 C108 100 116 92 128 88 L121 108 C142 116 156 130 160 160Z', tc.dark);
  fill(ctx, 'M0 160 C4 130 18 116 40 108 L34 88 C46 92 54 100 58 112 C44 124 38 140 38 160Z', tc.main);
  stroke(ctx, 'M34 88 C46 92 54 100 58 112 M8 160 C12 138 22 126 36 118', tc.light, 2);
  fill(ctx, 'M52 44 C40 70 46 98 34 132 C32 144 32 152 34 160 L126 160 C128 150 126 140 124 130 C114 98 118 70 108 44 C100 22 60 22 52 44Z', '#8d9aa3');
  fill(ctx, 'M52 44 C40 70 46 98 34 132 C32 144 32 152 34 160 L62 160 L64 60Z', '#c3cdd3');
  elfEars(ctx, BROWN, { len: 66, tip: 48 });
  // Cream dress under a breastplate of silver leaves.
  fill(ctx, 'M42 160 C42 134 52 120 66 114 L95 114 C110 120 119 134 119 160Z', '#f2e8cf');
  fill(ctx, 'M84 114 L95 114 C110 120 119 134 119 160 L88 160Z', '#cdbd97');
  leafy(ctx, 80, 164, 80, 119, 11, '#eef3f5', '#a3b0b7', '#7c8a92');
  leafy(ctx, 62, 164, 55, 124, 7, '#dfe7ea', '#a9b6bc', '#7c8a92');
  leafy(ctx, 99, 164, 106, 124, 7, '#b5c0c6', '#84929a', '#6a7880');
  fill(ctx, 'M80 126 C84 134 84 142 80 150 C76 142 76 134 80 126Z', tc.main);
  stroke(ctx, 'M80 128 L80 148', tc.light, 1.2);
  // Neck, and a collar like two leaves folded over each other.
  fill(ctx, 'M67 88 L95 88 L98 118 L63 118Z', BROWN.dark);
  fill(ctx, 'M67 88 L74 88 C73 100 74 110 78 118 L63 118Z', BROWN.tone);
  fill(ctx, 'M56 106 C66 116 76 119 84 118 L80 128 C68 128 58 120 56 106Z', '#eef3f5');
  fill(ctx, 'M105 105 C96 115 88 118 78 118 L82 128 C94 127 103 119 105 105Z', '#98a6ae');
  stroke(ctx, 'M56 106 C66 116 76 119 84 118', '#ffffff', 1.4);
  blob(ctx, 80.6, 122, 5, 5, '#5a4a86');
  blob(ctx, 80, 121.4, 3.8, 3.8, '#8f95f0');
  blob(ctx, 78.8, 120, 1.3, 1.3, '#ffffff');
  const head = skull({ w: 22.5, jaw: 13.5, chin: 103, tip: 5, top: 33 });
  flesh(ctx, head, BROWN.tone, BROWN.dark, BROWN.light);
  stroke(ctx, head, BROWN.line, 1.5);
  blob(ctx, 62.6, 82, 4.6, 3, 'rgba(206,106,78,0.24)');
  // She has seen this before.
  elfEyes(ctx, 70.6, { iris: '#8fa3dc', open: 0.8, heavy: 0.42, look: 0.4, lid: '#2c170d' });
  stroke(ctx, 'M62.4 65.6 Q68 61.8 75.6 65.4 M86.6 65.4 Q93.6 61.8 99.6 65.2', 'rgba(60,30,16,0.55)', 1.2);
  brow(ctx, 58.6, 60, 76, 60.4, 3.4, 2.4, '#9fabb2');
  brow(ctx, 103, 59.6, 86.4, 60.4, 3.4, 2.4, '#86939b');
  nose(ctx, { x: 81.6, top: 66, tip: 83, w: 4.6, dark: '#8a5838', light: '#d5a274' });
  lips(ctx, 73.6, 92, 91, 91.4, 0.8, BROWN);
  // Parted in the middle, and down over both shoulders.
  fill(ctx, 'M81 28 C62 24 50 36 50 56 C50 74 52 88 46 108 C42 124 38 142 42 160 L58 160 C52 142 58 124 60 106 C62 90 57 76 59.6 62 C62 48 72 40 81 38Z', '#dfe6ea');
  fill(ctx, 'M81 28 C100 24 111 36 111 56 C111 74 110 88 115 108 C119 124 122 142 118 160 L104 160 C110 142 103 124 101.6 106 C100 90 105 76 102.4 62 C99 48 91 40 81 38Z', '#b4c0c7');
  for (const d of ['M76 32 C60 38 55 50 55.6 64 C56 82 54 98 50 114 C47 128 45 142 48 158', 'M70 34 C62 40 58 48 58 58', 'M54 104 C52 118 50 132 53 150']) stroke(ctx, d, '#ffffff', 1.4);
  for (const d of ['M88 33 C100 40 106 50 106 64 C106 82 107 98 111 114 C114 128 115 142 112 158', 'M107 104 C109 118 111 134 109 150']) stroke(ctx, d, '#8a97a0', 1.4);
  stroke(ctx, 'M81 28 L81 38', '#8a97a0', 1.2);
  // The crown is alive. In spring it has to be clipped.
  const twigs = ['M50 50 C60 41 72 38 81 38.4 C91 38 102 41 112 50', 'M51 47 C62 42 74 36 86 40 C96 42 104 42 111 47', 'M56 45 C52 36 50 30 44 24', 'M66 40 C64 30 60 24 60 13', 'M81 38 C80 28 82 18 80 6', 'M95 40 C98 30 101 24 102 13', 'M105 45 C110 36 113 30 118 24', 'M62 29 C58 27 55 23 54 19', 'M99 28 C104 26 107 23 108 18', 'M81 24 C86 22 88 18 89 14'];
  for (const d of twigs) stroke(ctx, d, '#3f2c1a', 4);
  for (const d of twigs) stroke(ctx, d, '#8a6a44', 2.2);
  for (const [x0, y0, x1, y1] of [[60, 41, 52, 37], [73, 38, 70, 28], [89, 39, 94, 30], [102, 42, 111, 39]]) leafy(ctx, x0, y0, x1, y1, 2.4, '#9cc45a', '#6f9a45');
  for (const [x, y, r] of [[44, 23, 6.4], [60, 13, 7], [80, 8, 7.8], [102, 13, 7], [118, 23, 6.4], [54, 18, 4], [109, 17, 4], [89, 14, 4], [71, 40, 4.4], [92, 40, 4.4]]) flower(ctx, x, y, r, ['#8d92f2', '#686cd6'], '#f4f3ff');
  // Her sword stands beside her, and is as patient as she is.
  fill(ctx, 'M139 6 L144 20 L144 118 L134 118 L134 20Z', '#8b99a1');
  fill(ctx, 'M139 6 L139 118 L134 118 L134 20Z', '#f3f7f8');
  leafy(ctx, 139, 120, 118, 110, 4, '#dfe7ea', '#98a6ae', '#6f7d85');
  leafy(ctx, 139, 120, 159, 110, 4, '#98a6ae', '#c5d0d5', '#6f7d85');
  fill(ctx, 'M135.6 120 L142.4 120 L142 152 L136 152Z', tc.dark);
  for (let k = 0; k < 4; k++) stroke(ctx, `M136 ${126 + k * 7} L142 ${123 + k * 7}`, tc.light, 1.4);
}

function nettle(ctx, tc) {
  backdrop(ctx, '#5b6642', '#1c2215');
  // A quiver with more arrows than fit into it.
  for (const [x0, y0, x1, y1, a, b] of [[42, 150, 6, 84, '#f4efe2', '#cdbd97'], [44, 150, 18, 74, tc.main, tc.dark], [46, 150, 32, 80, '#f4efe2', '#cdbd97'], [42, 152, 1, 102, tc.light, tc.main], [48, 150, 43, 92, '#9cc45a', '#6f9a45']]) {
    stroke(ctx, `M${x0} ${y0} L${x1} ${y1}`, '#8a6238', 2);
    const l = Math.hypot(x1 - x0, y1 - y0);
    const [ux, uy] = [(x1 - x0) / l, (y1 - y0) / l];
    for (const [s, color] of [[-1, a], [1, b]]) {
      const [nx, ny] = [-uy * s * 6, ux * s * 6];
      fill(ctx, `M${x1} ${y1} L${x1 + nx + ux * 4} ${y1 + ny + uy * 4} L${x1 + nx - ux * 13} ${y1 + ny - uy * 13} L${x1 - ux * 19} ${y1 - uy * 19}Z`, color);
    }
  }
  fill(ctx, 'M14 122 L50 104 L64 136 L30 156Z', '#6b4527');
  fill(ctx, 'M38 110 L50 104 L64 136 L52 142Z', '#4a2e18');
  fill(ctx, 'M11 121 L49 102 L53 110 L15 129Z', '#a07042');
  stroke(ctx, 'M13 124 L50 105.6', '#d2a064', 1.4);
  // Her bow over the other shoulder.
  stroke(ctx, 'M112 160 C146 146 158 112 141 84 C136 74 137 64 146 58', '#4f3018', 7.4);
  stroke(ctx, 'M112 160 C146 146 158 112 141 84 C136 74 137 64 146 58', '#a9713f', 4.4);
  stroke(ctx, 'M146 58 L108 160', 'rgba(244,239,226,0.85)', 1.2);
  // Hair down to the nape.
  fill(ctx, 'M56 60 L52 92 L45 101 L57 100 L58 110 L67 103 L96 103 L103 110 L105 100 L117 102 L110 91 L106 60Z', '#83371a');
  elfEars(ctx, PALE, { len: 60, tip: 41 });
  // Jerkin, collar up.
  fill(ctx, 'M16 160 C20 134 40 120 62 114 L101 114 C122 119 140 134 144 160Z', '#6d7a56');
  fill(ctx, 'M101 114 C122 119 140 134 144 160 L104 160 C106 142 104 126 96 114Z', '#4c573c');
  stroke(ctx, 'M81 134 L81 160', '#333b28', 2);
  for (const y of [142, 152]) stroke(ctx, `M76 ${y - 3} L86 ${y + 3} M86 ${y - 3} L76 ${y + 3}`, '#c9a86c', 1.5);
  // Half a cape: the other half is still on a branch somewhere.
  fill(ctx, 'M10 160 C12 136 30 120 58 112 L70 122 C58 134 54 146 56 160Z', tc.main);
  fill(ctx, 'M38 160 C38 144 46 130 62 118 L70 122 C58 134 54 146 56 160Z', tc.dark);
  stroke(ctx, 'M16 160 C18 142 30 128 50 119', tc.light, 1.8);
  // Quiver strap.
  fill(ctx, 'M112 116 L121 120 L66 160 L52 160Z', '#6b4527');
  stroke(ctx, 'M114 118 L58 159', '#a07042', 1.4);
  fill(ctx, 'M68 88 L94 88 L97 116 L65 116Z', PALE.dark);
  // The scarf is wound twice and still trails.
  fill(ctx, 'M55 105 C66 113 94 113 106 104 C112 112 110 122 102 126 C88 132 70 132 59 126 C51 121 50 112 55 105Z', tc.main);
  fill(ctx, 'M90 111 C97 110 102 107 106 104 C112 112 110 122 102 126 C97 128 92 129.4 87 130 C92 124 92 118 90 111Z', tc.dark);
  stroke(ctx, 'M55 106 C66 114 94 114 105 105 M55 117 C68 123 92 123 107 115', tc.light, 1.7);
  fill(ctx, 'M92 124 L106 121 L114 150 L105 146 L99 153Z', tc.main);
  fill(ctx, 'M100 122.4 L106 121 L114 150 L105 146Z', tc.dark);
  const head = skull({ w: 22.5, jaw: 13, chin: 101, tip: 5, top: 36 });
  flesh(ctx, head, PALE.tone, PALE.dark, PALE.light);
  stroke(ctx, head, PALE.line, 1.5);
  blob(ctx, 62, 82, 5, 3.2, 'rgba(226,110,80,0.32)');
  blob(ctx, 96, 82, 4.2, 3, 'rgba(206,90,64,0.28)');
  freckled(ctx, 79, 'rgba(176,92,48,0.85)');
  // One look, and the gnat reconsiders.
  elfEyes(ctx, 70.4, { iris: '#6c9a3c', open: 0.98, heavy: 0.2, look: 1.8, lid: '#4a2412' });
  brow(ctx, 58, 58.6, 77.4, 66, 0.6, 4, '#9c4420');
  brow(ctx, 104.6, 58, 85.6, 66, 0.6, 4, '#83371a');
  stroke(ctx, 'M79.6 64.6 L79 60.6 M83.6 64.6 L84.4 60.8', 'rgba(150,80,50,0.7)', 1.1);
  nose(ctx, { x: 81.4, top: 67, tip: 81.6, w: 4.4, dark: '#cf9a74', light: '#fff0de' });
  // Mouth pulled to one side.
  stroke(ctx, 'M73 92.6 C78 91 85 90.4 93 90.6', '#8a3a2c', 2.2);
  stroke(ctx, 'M93.6 88.4 C95 89.8 95.2 91.6 94.4 93', '#a8573f', 1.3);
  stroke(ctx, 'M78 96.4 C81 95.4 85 95.4 87.6 96.4', 'rgba(176,96,70,0.7)', 1.6);
  // Hair she cuts herself, with a hunting knife.
  const mop = new Path2D('M58.6 94 L54 88 L51 91 L52.6 70 L49 60 L43 54 L51 45 L43 35 L54.6 34 L52 19 L64 25.6 L69 9 L78 20.6 L90 8 L92.6 22 L106 15 L104.6 29.6 L117 30 L109 42 L117 52 L110 60 L108.4 72 L110.6 92 L106.4 88 L102.6 94 L102.6 74 L100 58 L95 61 L94 51 L85 59.6 L82 49.6 L73 60.4 L70 51.6 L61 60 L59 74Z');
  fill(ctx, mop, '#d2662f');
  within(ctx, mop, () => {
    fill(ctx, 'M92 6 C98 26 96 42 88 50 L96 62 L98 96 L124 96 L122 6Z', '#a3451f');
    for (const d of ['M66 14 C62 28 60 40 62 56', 'M54 24 C56 34 56 44 57 56', 'M78 24 C72 34 70 42 72 54', 'M47 37 C52 42 54 48 55 58', 'M88 14 C84 26 82 38 83 50']) stroke(ctx, d, '#f08b4c', 2);
    for (const d of ['M102 20 C98 32 96 42 97 56', 'M113 33 C106 40 103 48 103 60']) stroke(ctx, d, '#7f3214', 1.8);
  });
  stroke(ctx, mop, 'rgba(70,24,8,0.8)', 1.4);
  // The leaf behind her ear has been there since Tuesday.
  leafy(ctx, 56, 66, 34, 28, 6.4, '#a8d062', '#6f9a45', '#4a6d33');
}

function forager(ctx, tc) {
  backdrop(ctx, '#66683c', '#22230f');
  // The basket on her back, full to the brim.
  fill(ctx, 'M4 160 L10 108 L62 108 L58 160Z', '#a87a40');
  for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) fill(ctx, `M${8 + k * 9 - r * 0.6 + (r % 2) * 3} ${112 + r * 10} h7 v7 h-7Z`, (r + k) % 2 ? '#c99a58' : '#8a5f30');
  for (const [x, y, r] of [[15, 104, 6], [26, 99, 7], [38, 103, 6.4], [20, 94, 5.4]]) {
    blob(ctx, x, y, r, r, '#b22e34');
    blob(ctx, x - r * 0.3, y - r * 0.35, r * 0.34, r * 0.28, '#f3a0a0');
  }
  fill(ctx, 'M42 107 L43 97 L51 97 L52 107Z', '#efe2c6');
  fill(ctx, 'M34 98 C36 86 58 86 60 98Z', '#c8793a');
  for (const [x, y] of [[42, 94], [50, 91.6], [55, 95]]) blob(ctx, x, y, 1.7, 1.3, '#f6e6c8');
  fill(ctx, 'M6 112 L8 105 L64 105 L64 112Z', '#d9ae6a');
  stroke(ctx, 'M8 105.6 L64 105.6', '#6b4520', 1.3);
  // Hair down her back.
  fill(ctx, 'M54 54 C46 84 48 104 42 122 L120 122 C112 104 114 84 107 54Z', '#5d3a20');
  elfEars(ctx, TAN, { len: 63, tip: 56 });
  // Linen shirt, apron, and a neckerchief.
  fill(ctx, 'M18 160 C22 134 42 120 62 114 L101 114 C122 119 138 134 142 160Z', '#efe3c6');
  fill(ctx, 'M101 114 C122 119 138 134 142 160 L106 160 C108 142 106 126 96 114Z', '#c9b88f');
  stroke(ctx, 'M32 160 C33 146 37 138 44 130 M127 160 C126 148 123 140 117 132', 'rgba(110,84,48,0.6)', 1.6);
  fill(ctx, 'M56 160 L60 128 L100 128 L106 160Z', '#6f9a45');
  fill(ctx, 'M88 128 L100 128 L106 160 L90 160Z', '#527635');
  leafy(ctx, 78, 157, 78, 138, 4.4, '#b7da78', '#8fbb55', '#4a6d33');
  for (const x of ['M60 129 L52 116', 'M100 129 L110 117']) stroke(ctx, x, '#7a5230', 5);
  fill(ctx, 'M68 88 L94 88 L97 116 L65 116Z', TAN.dark);
  fill(ctx, 'M57 107 C68 117 92 117 104 106 L106 117 C96 127 66 127 56 118Z', tc.main);
  fill(ctx, 'M92 114 C97 112.4 101 110 104 106 L106 117 C101 122 94 124.4 86 125Z', tc.dark);
  fill(ctx, 'M76 122 L85 122 L93 140 L82 137 L74 143Z', tc.main);
  fill(ctx, 'M81 122 L85 122 L93 140 L82 137Z', tc.dark);
  stroke(ctx, 'M57 107.6 C68 117.4 92 117.4 104 106.6', tc.light, 1.7);
  const head = skull({ w: 24, jaw: 15, chin: 101, tip: 6, top: 36 });
  flesh(ctx, head, TAN.tone, TAN.dark, TAN.light);
  stroke(ctx, head, TAN.line, 1.5);
  blob(ctx, 61.6, 82.6, 5.6, 3.8, 'rgba(224,92,70,0.36)');
  blob(ctx, 97, 82.6, 4.8, 3.6, 'rgba(202,76,58,0.32)');
  elfEyes(ctx, 70.4, { iris: '#5f8a3a', open: 1.24, look: 0.8, lid: '#4a2a1a' });
  brow(ctx, 59, 60.6, 76, 61.6, 3.6, 3, '#5d3a20');
  brow(ctx, 103, 60, 87, 61.6, 3.6, 3, '#4d2f19');
  nose(ctx, { x: 81.6, top: 67, tip: 82, w: 5.2, dark: '#b9815a', light: '#f7d3ac' });
  // A smile with a gap in it, and juice at the corner.
  fill(ctx, 'M69.6 88 C76 91 88 91 95 87 C93 98.6 73.6 99.6 69.6 88Z', '#7c2f28');
  fill(ctx, 'M71.4 89 C77 91.2 88 91.2 93.4 88.2 C92 92.6 74 93.4 71.4 89Z', '#fbf6ea');
  stroke(ctx, 'M82.4 90.6 L82.4 93', '#7c2f28', 1.5);
  stroke(ctx, 'M68.6 87 C76 91 88 91 96 86', '#6b2620', 1.5);
  stroke(ctx, 'M66.8 85 C66.4 87 67 88.6 68.4 89.6 M97.6 83.8 C98.6 85.6 98 87.4 96.8 88.4', 'rgba(140,70,50,0.6)', 1.2);
  blob(ctx, 95.4, 92, 1.9, 2.3, '#a02a3a');
  // Two plaits in front.
  for (const [x, a, b] of [[51, '#7a4e2c', '#a06f42'], [109, '#5d3a20', '#7a4e2c']]) {
    for (let k = 0; k < 6; k++) blob(ctx, x + (k % 2 ? 1.8 : -1.8), 82 + k * 8.4, 5.6, 5.8, k % 2 ? a : b, k % 2 ? 0.5 : -0.5);
    fill(ctx, `M${x - 4.6} 128 h9.2 v5 h-9.2Z`, tc.main);
    fill(ctx, `M${x - 4} 133 h8 l-2 11 h-3Z`, a);
  }
  fill(ctx, 'M57 72 C54 50 62 40 80 40 C99 40 107 50 104.6 72 C102 60 96 54 84 53 C74 53 62 58 57 72Z', '#6d4426');
  // A straw hat that wants to be a sunflower.
  const petal = (x0, y0, x1, y1, w, c) => leafy(ctx, x0, y0, x1, y1, w, c[0], c[1], '#94692a');
  const LIT = ['#f2d483', '#d9b254'];
  const DIM = ['#cfa64c', '#b0873a'];
  for (const [x0, x1, y1] of [[70, 58, -2], [92, 102, -2], [81, 80, -8]]) petal(x0, 44, x1, y1, 8, DIM);
  fill(ctx, 'M55 58 L54 40 C54 18 66 10 80 10 C96 10 107 18 107 40 L106 58Z', '#e3bf66');
  fill(ctx, 'M88 10.6 C100 13 107 22 107 40 L106 58 L92 58 C95 34 94 20 88 10.6Z', '#b88e3e');
  for (const d of ['M61 32 C62 24 66 18 73 13', 'M74 30 C74 24 76 17 79 11', 'M88 30 C89 24 88 18 86 12', 'M100 32 C99 24 96 18 92 14']) stroke(ctx, d, 'rgba(140,96,34,0.6)', 1.2);
  fill(ctx, 'M54 34 C68 27 94 27 107 34 L107.4 44 C94 37 68 37 53.6 44Z', tc.main);
  fill(ctx, 'M93 29.4 C98 30.4 103 32 107 34 L107.4 44 C103 41.8 98 40 93 39Z', tc.dark);
  for (const [x0, y0, x1, y1, w] of [[62, 57, 9, 42, 11], [98, 57, 151, 42, 11], [63, 56, 24, 20, 11], [97, 56, 136, 20, 11]]) petal(x0, y0, x1, y1, w, x1 < 80 ? LIT : DIM);
  for (const [x0, x1, y1] of [[66, 46, 30], [95, 115, 30], [73, 65, 34], [89, 97, 34], [81, 81, 37]]) petal(x0, 58, x1, y1, 8, x1 < 90 ? LIT : DIM);
  fill(ctx, 'M56 57 C66 51 96 51 105 57 C96 62 66 62 56 57Z', '#d9b254');
  stroke(ctx, 'M56 57.6 C66 62 96 62 105 57.6', 'rgba(94,62,20,0.8)', 1.5);
}

function briar(ctx, tc) {
  backdrop(ctx, '#4d6473', '#18222a');
  elfEars(ctx, PALE, { len: 66, tip: 46 });
  // Tabard between shoulders of silver leaves.
  fill(ctx, 'M30 160 C32 134 46 120 62 114 L101 114 C116 120 130 134 132 160Z', '#6f9a45');
  fill(ctx, 'M56 160 L60 116 L101 116 L106 160Z', tc.main);
  fill(ctx, 'M88 116 L101 116 L106 160 L91 160Z', tc.dark);
  leafy(ctx, 82, 158, 82, 132, 6, '#f2e8cf', '#d8c9a4', tc.dark);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(81, 0);
    ctx.scale(s, 1);
    const c = s < 0 ? ['#e9eff1', '#b4c0c6'] : ['#a3b0b7', '#7d8b93'];
    for (const [x0, y0, x1, y1, w] of [[24, 124, 72, 164, 11], [22, 120, 69, 148, 10], [20, 116, 58, 131, 8]]) {
      leafy(ctx, x0, y0, x1, y1, w, c[0], c[1], '#5f6d75');
    }
    ctx.restore();
  }
  fill(ctx, 'M67 88 L95 88 L98 118 L64 118Z', PALE.dark);
  fill(ctx, 'M58 106 C68 115 94 115 104 105 L106 117 C94 126 68 126 57 118Z', '#d5dee2');
  fill(ctx, 'M90 112 C96 110.6 101 108.4 104 105 L106 117 C100 121.6 94 123.6 86 124.2Z', '#8f9da5');
  stroke(ctx, 'M58 106.6 C68 115.4 94 115.4 104 105.6', '#ffffff', 1.5);
  const head = skull({ w: 23, jaw: 15.5, chin: 102, tip: 6, top: 36 });
  flesh(ctx, head, PALE.tone, PALE.dark, PALE.light);
  stroke(ctx, head, PALE.line, 1.5);
  blob(ctx, 63, 83, 4.6, 3.2, 'rgba(226,110,80,0.3)');
  freckled(ctx, 80, 'rgba(178,100,58,0.75)');
  elfEyes(ctx, 71, { iris: '#4f8fae', open: 1.08, heavy: 0.06, look: 0.8, lid: '#4a2412' });
  brow(ctx, 59, 62.4, 76.6, 64.2, 1.6, 3.4, '#a44c24');
  brow(ctx, 103, 62, 86.6, 64.2, 1.6, 3.4, '#8a3d1c');
  nose(ctx, { x: 81.6, top: 67, tip: 83, w: 4.8, dark: '#cf9a74', light: '#fff0de' });
  lips(ctx, 73, 92.4, 92, 91, 1, PALE);
  // Someone once got past her. He still limps.
  stroke(ctx, 'M91.6 77 L97.4 85.6', '#fbe0cc', 1.8);
  stroke(ctx, 'M92.6 76.6 L98.2 85', 'rgba(160,84,62,0.7)', 0.8);
  // An open helm like a folded leaf, with room for the ears.
  fill(ctx, 'M56 66 C50 42 60 20 81 4 C102 20 112 42 106 66 C103 58 97 53.6 90 52 L81 60 L72 52 C65 53.6 59 58 56 66Z', '#ccd6da');
  fill(ctx, 'M81 4 C102 20 112 42 106 66 C103 58 97 53.6 90 52 L81 60Z', '#93a1a9');
  fill(ctx, 'M81 4 C68 20 62 36 62 55.6 C59.4 58 57.4 61.6 56 66 C50 42 60 20 81 4Z', '#f1f5f6');
  for (const [x0, y0, x1, y1, x2, y2] of [[81, 46, 70, 42, 60, 48], [81, 34, 70, 30, 59, 36], [81, 22, 74, 20, 66, 25]]) {
    stroke(ctx, `M${x0} ${y0} Q${x1} ${y1} ${x2} ${y2}`, '#8494a0', 1.5);
    stroke(ctx, `M${x0} ${y0} Q${162 - x1} ${y1} ${162 - x2} ${y2}`, '#64737d', 1.5);
  }
  stroke(ctx, 'M81 5 L81 59', '#5f6d75', 3);
  stroke(ctx, 'M80.4 8 L80.4 57', '#f8fbfb', 1.2);
  stroke(ctx, 'M56 66 C59 58 65 53.6 72 52 L81 60 L90 52 C97 53.6 103 58 106 66', '#5f6d75', 1.8);
  // Cheek guards.
  leafy(ctx, 58, 60, 65, 101, 5, '#c3ced3', '#eef3f5', '#7d8b93');
  leafy(ctx, 104, 60, 97, 101, 5, '#93a1a9', '#77868e', '#5f6d75');
  // Her plume is a leaf in the color of her side.
  leafy(ctx, 81, 8, 118, 2, 6, tc.main, tc.dark, tc.light);
  // The braid she is so proud of.
  for (let k = 0; k < 8; k++) {
    const x = 108 - Math.sin(k * 0.36) * 9;
    const y = 88 + k * 8.4;
    blob(ctx, x + (k % 2 ? 3 : -3), y, 7.2, 6.6, k % 2 ? '#a44c24' : '#d2702f', k % 2 ? 0.6 : -0.6);
    stroke(ctx, `M${x + (k % 2 ? 6 : -6)} ${y - 3} Q${x} ${y + 1} ${x + (k % 2 ? -2 : 2)} ${y + 4}`, k % 2 ? '#7f3516' : '#f09a5c', 1.2);
  }
  // Shield up, always.
  fill(ctx, 'M-8 172 C-10 138 8 116 30 104 C50 118 60 142 52 172Z', '#5f6d75');
  fill(ctx, 'M-5 172 C-6 140 10 120 30 108 C47 121 56 143 49 172Z', '#e9eff1');
  fill(ctx, 'M-1 172 C-2 144 12 126 29.6 114 L25 172Z', tc.main);
  fill(ctx, 'M29.6 114 C43 126 51 145 45 172 L25 172Z', tc.dark);
  stroke(ctx, 'M30 110 L25 172', '#f2e8cf', 3);
  for (const [y, w] of [[128, 9], [140, 15], [152, 19]]) stroke(ctx, `M${29 - (y - 114) * 0.08} ${y + 6} L${28 - w} ${y - 2} M${29 - (y - 114) * 0.08} ${y + 6} L${27 + w} ${y - 2}`, '#f2e8cf', 1.8);
}

// An old sea chart with a compass rose.
function narrator(ctx) {
  ctx.fillStyle = '#15110c';
  ctx.fillRect(0, 0, BOARD, BOARD);
  // Parchment with a torn edge.
  const edge = [];
  const N = 56;
  for (let k = 0; k < N; k++) {
    const side = Math.floor((k / N) * 4);
    const t = (k / N) * 4 - side;
    const inset = 9 + hash(k * 7 + 3) * 4.4;
    const a = 9 + t * 142;
    edge.push(side === 0 ? [a, inset] : side === 1 ? [160 - inset, a] : side === 2 ? [160 - a, 160 - inset] : [inset, 160 - a]);
  }
  const sheet = new Path2D(`M${edge.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L')}Z`);
  fill(ctx, sheet, '#dcc593');
  within(ctx, sheet, () => {
    const g = ctx.createRadialGradient(76, 72, 20, 80, 80, 104);
    g.addColorStop(0, 'rgba(255,244,208,0.55)');
    g.addColorStop(0.6, 'rgba(200,160,96,0.1)');
    g.addColorStop(1, 'rgba(104,62,22,0.75)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, BOARD, BOARD);
    for (let k = 0; k < 26; k++) blob(ctx, hash(k * 3) * 160, hash(k * 7 + 1) * 160, 3 + hash(k) * 9, 2 + hash(k * 5) * 7, 'rgba(130,86,38,0.07)');
    // Lines of bearing run out from the rose.
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      stroke(ctx, `M84 88 L${84 + Math.cos(a) * 160} ${88 + Math.sin(a) * 160}`, 'rgba(120,64,34,0.28)', 0.8);
    }
    // Coasts.
    const land = [
      'M0 0 L62 0 C58 12 48 16 50 26 C52 34 40 36 36 32 C28 28 24 40 28 48 C30 58 20 62 14 58 L0 62Z',
      'M160 28 C146 28 140 36 144 44 C148 52 138 58 142 66 C146 74 154 72 160 74Z',
      'M0 118 C12 114 22 120 26 128 C30 138 42 136 46 144 C48 152 44 156 44 160 L0 160Z',
      'M122 138 C130 130 144 132 148 140 C152 148 140 154 130 152 C120 150 116 144 122 138Z',
      'M112 14 C120 10 128 14 126 20 C122 26 110 24 112 14Z',
    ];
    for (const d of land) {
      stroke(ctx, d, 'rgba(56,104,112,0.4)', 7);
      fill(ctx, d, '#c2a263');
      stroke(ctx, d, '#6b4320', 1.6);
    }
    // Hills, trees, waves.
    for (const [x, y] of [[12, 22], [22, 17], [33, 12], [10, 40], [12, 142], [24, 150], [150, 46], [136, 142]]) stroke(ctx, `M${x - 5} ${y + 4} L${x} ${y - 4} L${x + 5} ${y + 4} M${x} ${y - 4} L${x + 1.6} ${y + 3}`, '#7a5228', 1.3);
    for (const [x, y] of [[70, 26], [96, 40], [130, 92], [38, 82], [60, 142], [100, 148], [20, 92], [140, 114]]) stroke(ctx, `M${x - 7} ${y} q3.5 -5 7 0 q3.5 -5 7 0`, 'rgba(56,96,108,0.75)', 1.4);
    // A course marked out, and its end.
    ctx.setLineDash([4, 3.4]);
    stroke(ctx, 'M44 40 C58 62 40 96 58 116 C74 132 100 136 118 124', '#a3301f', 2);
    ctx.setLineDash([]);
    stroke(ctx, 'M116 118 L126 128 M126 118 L116 128', '#a3301f', 3);
    // Something in the deep.
    stroke(ctx, 'M104 60 q5 -11 10 0 q5 -9 9 0 q4 -6 7 1', '#4f6a5e', 3.2);
    stroke(ctx, 'M104 60 C102 54 98 50 94 52 C92 54 95 56 98 56', '#4f6a5e', 2.6);
    blob(ctx, 96.6, 52.6, 0.9, 0.9, '#f4e9c8');
  });
  // Compass rose.
  const cx = 84;
  const cy = 88;
  blob(ctx, cx, cy, 31, 31, 'rgba(240,222,170,0.72)');
  for (const [r, w] of [[31, 2], [27.6, 0.9], [14, 1]]) {
    ctx.strokeStyle = '#6b4320';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2;
    const r = k % 4 ? 29.4 : 27.6;
    stroke(ctx, `M${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r} L${cx + Math.cos(a) * 31} ${cy + Math.sin(a) * 31}`, '#6b4320', 1);
  }
  const point = (a, r, w, light, dark) => {
    const tip = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    for (const [s, color] of [[-1, light], [1, dark]]) {
      const b = a + (s * Math.PI) / 4;
      fill(ctx, `M${cx} ${cy} L${cx + Math.cos(b) * w} ${cy + Math.sin(b) * w} L${tip[0]} ${tip[1]}Z`, color);
    }
    stroke(ctx, `M${cx + Math.cos(a - Math.PI / 4) * w} ${cy + Math.sin(a - Math.PI / 4) * w} L${tip[0]} ${tip[1]} L${cx + Math.cos(a + Math.PI / 4) * w} ${cy + Math.sin(a + Math.PI / 4) * w}`, '#4a2c12', 0.9);
  };
  for (let k = 0; k < 4; k++) point((k / 4) * Math.PI * 2 + Math.PI / 4, 25, 7, '#c79a4a', '#8a5a26');
  for (let k = 0; k < 4; k++) point((k / 4) * Math.PI * 2, k === 3 ? 41 : 35, 9, k === 3 ? '#d2452f' : '#3f7f92', k === 3 ? '#8c2416' : '#1f4b5c');
  blob(ctx, cx, cy, 4.4, 4.4, '#4a2c12');
  blob(ctx, cx, cy, 3, 3, '#f0c84a');
  // Fleur over north.
  fill(ctx, `M${cx} ${cy - 53} C${cx + 5} ${cy - 47} ${cx + 3} ${cy - 44} ${cx} ${cy - 42} C${cx - 3} ${cy - 44} ${cx - 5} ${cy - 47} ${cx} ${cy - 53}Z`, '#8c2416');
  stroke(ctx, `M${cx - 6} ${cy - 45} C${cx - 7} ${cy - 41} ${cx - 3} ${cy - 41} ${cx} ${cy - 43} C${cx + 3} ${cy - 41} ${cx + 7} ${cy - 41} ${cx + 6} ${cy - 45}`, '#8c2416', 1.6);
  stroke(ctx, sheet, 'rgba(60,34,12,0.8)', 1.4);
}

const PORTRAITS = { thorne, wren, gorra, mog, regent, narrator, peasant, footman, peon, grunt, ilsabet, nettle, forager, briar };
// Whose colors they wear if nobody says otherwise. The rest wear blue.
const OWNERS = { gorra: 1, mog: 1, peon: 1, grunt: 1, ilsabet: 2, nettle: 2, forager: 2, briar: 2 };

export const PORTRAIT_NAMES = Object.keys(PORTRAITS);

/**
 * Paints a portrait `size` pixels square at the canvas origin. `owner` picks
 * the team colour; humans default to blue, orcs to red and elves to purple.
 */
export function drawPortrait(ctx, who, size, owner = OWNERS[who] ?? 0) {
  const paint = PORTRAITS[who] || narrator;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, size, size);
  ctx.clip();
  ctx.scale(size / BOARD, size / BOARD);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  paint(ctx, team(owner));
  if (paint !== narrator) vignette(ctx);
  ctx.restore();
}
