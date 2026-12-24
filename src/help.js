// The words under "How to play". They call everything by the names of one side, so that
// nobody has to read three names for a farm.

import { SPELLS, defsOf } from './config.js';

const CONTROLS = `
<h3>Controls</h3>
<table>
<tr><td>Click or drag</td><td>Select a unit or box a group</td></tr>
<tr><td>Right-click</td><td>Move, attack, mine, chop or deliver, depending on what you click</td></tr>
<tr><td>Shift + right-click</td><td>Do this after what they are doing now. Shift also queues attacks, spells and buildings</td></tr>
<tr><td>Shift + click</td><td>Add or remove a unit from the selection</td></tr>
<tr><td>Drag with a wall</td><td>Lays a whole line of it. The picked workers share the work</td></tr>
<tr><td>Double-click</td><td>Select every unit of that type on screen</td></tr>
<tr><td>Ctrl + 1 to 9</td><td>Save a control group. Press the number to recall it, twice to jump there</td></tr>
<tr><td>Arrows or screen edges</td><td>Scroll the map</td></tr>
<tr><td>Mouse wheel, + and −</td><td>Zoom in and out (3D view); the wheel scrolls in the classic view</td></tr>
<tr><td>Minimap</td><td>Click to look; right-click to send the selection</td></tr>
<tr><td>Space</td><td>Center on the selection</td></tr>
<tr><td>I</td><td>Go to a worker with nothing to do</td></tr>
<tr><td>J</td><td>Go to your hero, or to the next one</td></tr>
<tr><td>N</td><td>Look where you were attacked last, or where an ally points</td></tr>
<tr><td>Alt + click</td><td>Show your allies a spot, on the map or the minimap. A computer ally sends its army there. Or press Z first, then click</td></tr>
<tr><td>Middle button</td><td>Drag the map along. With Ctrl, turn it (3D view)</td></tr>
<tr><td>, and .</td><td>Turn the map by an eighth (3D view). Home turns it back</td></tr>
<tr><td>Touch screen</td><td>Tap to pick and to give orders, drag to look around, two fingers to zoom, or twist them to turn the map. Hold a finger still for the other mouse button, or to draw a box; hold it on an order to read about it</td></tr>
<tr><td>Enter</td><td>Write to the others in a network game</td></tr>
<tr><td>Esc</td><td>Cancel an order, or open the menu, where you can also save</td></tr>
</table>
<details><summary>With a game controller</summary>
<table>
<tr><td>Left stick</td><td>The pointer, on every page. Pushed against the edge, it scrolls the map</td></tr>
<tr><td>Right stick</td><td>Scroll</td></tr>
<tr><td>A</td><td>Pick, press or put down. Hold it to draw a box; press it twice for everybody of that kind</td></tr>
<tr><td>X</td><td>Send the picked units there: move, attack, mine or board, depending on what is there</td></tr>
<tr><td>Y</td><td>Attack there, and fight whoever is met on the way</td></tr>
<tr><td>B</td><td>Cancel, let go, or back to the last page</td></tr>
<tr><td>Hold LT</td><td>The orders in the panel: point the left stick at one of the nine, then A</td></tr>
<tr><td>Hold RT</td><td>Like Shift: add to the selection, or give an order for afterwards</td></tr>
<tr><td>LB, RB</td><td>Zoom. Hold both to turn the map with the right stick (3D view)</td></tr>
<tr><td>D-pad</td><td>Up: everybody who can fight. Right: a worker with nothing to do. Down: the last alarm. Left: your town hall</td></tr>
<tr><td>RT + D-pad</td><td>Pick one of four groups. Keep it pressed to make the group</td></tr>
<tr><td>View</td><td>The next line of a conversation, or back to the selection</td></tr>
<tr><td>Menu</td><td>The menu</td></tr>
</table>
<p>These are the names on an Xbox controller. On others, the buttons in the same places do the same.</p>
</details>
<p>Every order button shows its hotkey in the corner. The settings can put these keys in a block on the left of the keyboard instead. With a town hall or barracks selected, right-click the map to set a rally point.</p>`;

// What is good to know about each side.
const SIDES = {
  human: 'Humans wear the best armor and outrange the orcs on foot.',
  orc: 'Orcs hit harder than anybody, and their riders are fast.',
  elf: 'Elves are quick, and their archers and towers shoot the farthest, but a blow hurts them more than others. Their buildings mend themselves.',
};

const IRREGULAR = { 'Ship of the Line': 'Ships of the Line', 'Singing Stones': 'Singing Stones' };
const many = (name) => IRREGULAR[name] || name + (/(s|ch|sh|x)$/.test(name) ? 'es' : 's');
const a = (name) => (name === IRREGULAR[name] ? name : `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`);
const upper = (text) => text[0].toUpperCase() + text.slice(1);

/** @param {string} faction whose names to use; anything unknown reads as the humans */
export function helpHtml(faction) {
  const { units: u, buildings: b } = defsOf(faction);
  const keep = b.townhall.keep.name;
  const [auto, , third] = u.caster.spells.map((id) => SPELLS[id].name);
  return `${CONTROLS}
<h3>Getting started</h3>
<ul>
<li>Right-click the gold mine or the forest edge with your ${many(u.peasant.name)} selected. They carry 10 gold or lumber per trip back to the ${b.townhall.name}.</li>
<li>Every unit eats 1 food. Each ${b.farm.name} feeds 4 more.</li>
<li>${upper(a(b.barracks.name))} trains fighters. ${upper(a(b.lumbermill.name))} unlocks ${many(u.archer.name)} and ${many(b.tower.name)}. ${upper(a(b.blacksmith.name))} unlocks ${many(u.knight.name)} and upgrades.</li>
<li>${upper(a(b.foundry.name))} unlocks ${many(u.catapult.name)} and the largest warships, and lets you raise ${a(b.roost.name)} for ${many(u.flyer.name)}. It also makes ${many(u.scout.name)}: unarmed, but they see far and can explore the map by themselves (E).</li>
<li>${Object.values(SIDES).join(' ')}</li>
<li>The computer attacks in waves: the first comes around minute 7 on Easy, 5 on Normal and 3½ on Hard. Destroy every enemy building and unit to win.</li>
</ul>
<h3>Powder</h3>
<ul>
<li>${upper(a(u.barrow.name))} blows up once. Send it at a building, or light the fuse (F) next to trees or rocks to open a way through.</li>
<li>It dies quickly, so let somebody else go first.</li>
</ul>
<h3>Magic</h3>
<ul>
<li>With ${a(b.barracks.name)} and ${a(b.lumbermill.name)}, ${a(b.townhall.name)} can grow into ${a(keep)}. It brings in a fifth more gold, and makes room for ${a(b.sanctum.name)}, where ${many(u.caster.name)} train.</li>
<li>Spells cost mana, the violet bar, which comes back by itself. ${many(u.caster.name)} cast ${auto} on their own; everything else waits for your word.</li>
<li>Click a spell, then its target. Hold Shift to cast it again. The ${b.sanctum.name} can research the third spell, ${third}, and after that more mana.</li>
</ul>
<h3>At sea</h3>
<ul>
<li>Build ${a(b.shipyard.name)} where land meets water. You find it under Build Advanced Structure.</li>
<li>Ships need oil. Right-click an oil patch with ${a(u.tanker.name)} to build ${a(b.oilplatform.name)} there; it then ferries the oil home.</li>
<li>Right-click ${a(u.transport.name)} with your troops to board it. Then right-click any shore with it to land them, or click a passenger in the panel to put just that one ashore.</li>
<li>${many(u.destroyer.name)} are quick and can hit flyers. ${many(u.battleship.name)} outrange towers and flatten coasts.</li>
<li>${many(u.diver.name)} hide under water and only sink what floats. Towers, flyers and others of their kind can spot them, ${a(u.scout.name)} from farthest away.</li>
</ul>
<h3>Heroes</h3>
<ul>
<li>Heroes heal on their own and have a special ability on F. Most missions are lost if they fall. In a battle with heroes, ${a(b.townhall.name)} can call them back.</li>
<li>Click a conversation to skip to the next line.</li>
</ul>`;
}
