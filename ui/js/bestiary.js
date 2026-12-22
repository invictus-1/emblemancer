// Every rare particle: its name, how rare it is and how to draw it. The particles, the clicks that catch one and the Bestiary all use this list.
// No page needed here, so the worker can use it too.
import { RARE } from './rare.js';
import { RARE2, SMALL, ODD } from './extra.js';
import * as L from './legends.js';
import { FRESH_RARE } from './freshrare.js';
import './uniques.js'; // the detailed ones take their place in RARE and RARE2
const { sin, floor } = Math;

export const RATE = { small: 1 / 500, kind: 1 / 1000, big: 1 / 6000 }; // out of all particles that appear
export const LASTS = { small: 4.5, kind: 5, big: 6 }; // seconds
export const ALL = {}, BIG = [], FAMILY = {}; // ALL: id -> entry. BIG: groups of big ones, every group is equally likely. FAMILY: small ones that are versions of each other
const add = (id, size, name, text, f, more) => ALL[id] = { id, size, name, text, f, ...more };

// ---------- the big ones: any kind can bring them ----------
for (const l of [
  [['duckholy', 'Holy Duck', 'It has a halo and six pairs of wings. It forgives you.', L.holyDuck], ['duckdemon', 'Demon Duck', 'It came up from below, and it breathes fire.', L.demonDuck], ['duckrainbow', 'Rainbow Duck', 'It leaves a rainbow behind with every hop.', L.rainbowDuck]],
  [0, 1, 2, 3, 4].map(n => ['dance' + n, ['Disco Skeleton', 'Swinging Skeleton', 'Moonwalking Skeleton', 'Jumping Skeleton', 'Breakdancing Skeleton'][n], ['It points at the stars.', 'Both arms, all night long.', 'It walks forward and goes backward.', 'It jumps until its bones rattle.', 'It spins on one hand.'][n], o => L.skeleton({ ...o, n })]),
  [['ufo', 'Flying Saucer', 'It only wants the cow.', L.ufoCow], ['ufocrash', 'Crashing Saucer', 'It is a very bad driver.', L.ufoCrash], ['ufofix', 'Repairing Saucer', 'The pilot brought a hammer. That should do it.', L.ufoRepair]],
  [['whale', 'Space Whale', 'It has stars in its skin and a planet for company. Listen, it sings.', L.spaceWhale]],
  [['dino', 'Gentleman Dinosaur', 'It has a top hat, an eyeglass and a jetpack. It greets you before it roars.', L.dinosaur]],
  [['door', 'Door with Teeth', 'Something knocks. Do not open it.', L.doorTeeth], ['doortentacles', 'Door with Tentacles', 'Something knocks with eight arms.', L.doorTentacles], ['dooreyes', 'Door with Eyes', 'It saw you first.', L.doorEyes]],
  [['skydragon', 'Sky Dragon', 'It swims through the clouds and breathes fire.', L.skyDragon]],
]) BIG.push(l.map(([id, name, text, f]) => add('big/' + id, 'big', name, text, f).id));

// ---------- each kind has its own ----------
for (const [k, name, text] of [
  ['embers', 'Phoenix', 'It rises out of the embers, reborn.'], ['sparks', 'Grand Firework', 'One rocket. The whole sky lights up.'], ['flames', 'Burning Skull', 'Its hair is on fire. It likes that.'], ['smoke', 'Smoke Skull', 'The smoke has a face.'], ['boom', 'Underground Explosion', 'First the ground bulges. Then it is raining rocks.'],
  ['wind', 'Tornado', 'It takes everything with it.'], ['snow', 'Snowman', 'It dances in the snow.'], ['stars', 'Supernova', 'A star ends with a flash.'], ['fireflies', 'Firefly Heart', 'The fireflies fly in the shape of a heart.'], ['lightning', 'Lightning Heart', 'Love at first strike.'],
  ['magic', 'Magic Hat', 'There is a rabbit in it.'], ['pulse', 'Radio Tower', 'It sends out signals. Is anybody listening?'], ['occult', 'Summoning Circle', 'An eye opens in the middle.'], ['void', 'Lost Planet', 'It falls into the black hole.'], ['rift', 'The One Who Climbs Out', 'Reality breaks, and it holds the edges open.'],
  ['crystals', 'Giant Diamond', 'It is far too big for a ring.'], ['glitch', 'Endless Pop-ups', 'Close one, and three more open.'], ['code', 'Space Invader', 'It moves down one row at a time.'],
  ['tentacles', 'Octopus', 'Now you know whose tentacles they are.'], ['eyes', 'The Giant Eye', 'It watches you draw.'], ['maws', 'The Dot Eater', 'It eats dots all day.'], ['ghosts', 'King Ghost', 'It kept its crown.'], ['skulls', 'Skull King', 'He is made of gold.'], ['bats', 'Bat and Moon', 'It flies past the full moon.'],
  ['spiders', 'Spider Queen', 'The web belongs to her.'], ['chains', 'The Great Lock', 'It rattles, and then it opens.'], ['toxic', 'Danger Sign', 'Do not touch the green stuff.'], ['gears', 'Old Clock', 'It runs a little too fast.'], ['bubbles', 'Goldfish in a Bubble', 'It has its own small sea.'], ['ducks', 'Duck King', 'All ducks bow.'],
]) add('kind/' + k, 'kind', name, text, RARE[k], { kind: k, type: 1 });
for (const [k, name, text, n] of [
  ['stars', 'Great Bear', 'The Big Dipper wakes up and walks away.', 0], ['stars', 'Hydra', 'Five heads made of stars.', 1], ['stars', 'Gemini', 'The twins step out of the sky and high-five.', 2], ['sparks', 'Skull Firework', 'The last rocket had a skull inside.'], ['flames', 'Fire-Breather', 'A whole dragon. Stay out of the way.'], ['wind', 'Cyclone', 'The cow is fine. It is in the eye of the storm.'], ['lightning', 'Ball Lightning', 'It floats around, and then it is gone.'],
  ['fireflies', 'Hot Air Balloon', 'The duck is the captain.'], ['pulse', 'Heart Monitor', 'Beep. Beep. Beep.'],
  ['magic', 'Night Butterfly', 'There are eyes on its wings.'], ['void', 'Big Bang', 'First there is nothing. Then there is everything.'], ['occult', 'The Wrong Ritual', 'They tried to summon a demon. The cactus got mixed in.'], ['rift', 'The Watcher', 'The great portal opens, and it looks through.'], ['glitch', 'Blue Screen', 'This drawing ran into a problem.'], ['tentacles', 'Flower with Teeth', 'It is hungry, not pretty.'],
  ['skulls', 'The Hand', 'It comes out of the ground and waves.'], ['bats', 'The Reaper', 'The ravens fly around him.'], ['spiders', 'Skull Spider', 'It wears a skull.'], ['gears', 'Broken Time', 'The clock runs backwards.'], ['bubbles', 'Lion\'s Mane Jellyfish', 'The biggest jellyfish in the sea. Do not touch the threads.'], ['ducks', 'Goose King', 'He screams, and his crown screams with him.'],
]) add('kind/' + k + '2' + (n ?? ''), 'kind', name, text, n === undefined ? RARE2[k] : o => RARE2[k]({ ...o, n }), { kind: k, type: 2 });
for (const [kind, type, name, text, f] of FRESH_RARE) add('kind/' + kind + (type > 1 ? type : ''), 'kind', name, text, f, { kind, type });
const OWN = {}; for (const e of Object.values(ALL)) if (e.kind) (OWN[e.kind + e.type] ||= []).push(e.id);
export const own = (kind, type) => OWN[kind + type] || OWN[kind + 1]; // the rare ones that belong to a kind. A type without its own shares the one of Type 1

// ---------- the small ones ----------
for (const l of [
  [['toast', 'Bread', 'Someone smiled at it, and it smiled back.'], ['loaf', 'Loaf of Bread', 'The whole family.'], ['pbj', 'Peanut Butter Jelly Sandwich', 'It drips a little.']],
  [['pizza', 'Slice of Pizza', 'The best slice.'], ['pizzafull', 'Full Pizza', 'Nobody has to share.'], ['pizzasquare', 'Square Pizza', 'It fits in the box without any gaps.']],
  [['toaster', 'Flying Toast', 'It jumped out of the toaster and kept going.']], [['donut', 'Donut', 'Pink, with sprinkles.']], [['banana', 'Banana', 'Watch your step.']], [['cow', 'Cow', 'It does not know how it got here.']], [['sock', 'Lost Sock', 'So this is where they go.']], [['wizard', 'Tiny Wizard', 'He is late for something.']], [['robot', 'Robot', 'Beep.']],
  [['penguin', 'Penguin', 'It lost its way.']], [['snowman', 'Little Snowman', 'He is melting. Be quick.']], [['bunny', 'Rabbit', 'It got out of the hat.']], [['hat', 'Top Hat', 'Its owner is a dinosaur.']], [['duck', 'Rubber Duck', 'Quack.']], [['catduck', 'Duck with a Hat', 'Very elegant.']], [['fish', 'Fish', 'It is not in the water.']], [['cactus', 'Happy Cactus', 'Please do not hug it.']],
  [['trex', 'Tiny Dinosaur', 'Its arms are even shorter now.']], [['jet', 'Rocket Dinosaur', 'It found the jetpack.']], [['rocket', 'Little Rocket', 'Three, two, one.']], [['smile', 'Smiley', 'Everything is fine.']], [['disco', 'Disco Ball', 'Party.']], [['diamond', 'Diamond', 'Finders keepers.']], [['window', 'Pop-up', 'Are you sure?']], [['skullcrown', 'Skull Prince', 'He will be king one day.']], [['lock', 'Lock and Shackle', 'Somebody got away.']],
]) for (const [id, name, text] of l) { add('small/' + id, 'small', name, text, ({ s, x, y, r, e, c, c2, t }) => SMALL[id](s, x, y, r / 5, sin(t * 4) * .3, e, c, c2, t)); FAMILY[id] = l.map(q => q[0]); }
export const little = (kind, a, b) => { const l = ODD[kind], m = FAMILY[l[floor(a * l.length)]]; return 'small/' + m[floor(b * m.length)]; }; // a and b are random numbers from 0 to 1
export const comesWith = e => e.kind ? [e.kind] : e.size === 'small' ? Object.keys(ODD).filter(k => ODD[k].some(q => FAMILY[q].includes(e.id.slice(6)))) : [];
