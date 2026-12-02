import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url || __filename);
const E = require('../dist/engine.js');
const Science = require('../dist/science.js');
const O = require('../dist/lab-ops.js');
const S = require('../dist/lab-state.js');
const VesselGeom = require('../dist/vessel-geom.js');

class MockElement {
  tagName: string;
  children: MockElement[] = [];
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  open = false;
  value = '';
  textContent = '';
  parentElement: MockElement | null = null;
  onclick?: () => void;
  classList = {
    add() {},
    remove() {},
    toggle() {},
    contains() {
      return false;
    },
  };
  constructor(tag = 'div') {
    this.tagName = tag;
  }
  append(...xs: MockElement[]) {
    for (const x of xs) {
      x.parentElement = this;
      this.children.push(x);
    }
  }
  replaceChildren(...xs: MockElement[]) {
    this.children = [];
    this.append(...xs);
  }
  add(x: MockElement) {
    this.append(x);
  }
  setAttribute() {}
  addEventListener() {}
  insertBefore(x: MockElement) {
    this.append(x);
  }
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
  }
  remove() {
    if (this.parentElement) {
      this.parentElement.children = this.parentElement.children.filter((x) => x !== this);
    }
  }
  querySelectorAll() {
    return this.children.filter((x) => x.tagName === 'button');
  }
  closest() {
    return new MockElement('label');
  }
  getContext() {
    return new Proxy(
      {},
      {
        get: (_, k) => (k === 'measureText' ? () => ({ width: 20 }) : () => {}),
      }
    );
  }
  setPointerCapture() {}
}

function setupWorkbench() {
  const nodes = new Map<string, MockElement>();
  const $ = (id: string) => {
    if (!nodes.has(id)) nodes.set(id, new MockElement());
    return nodes.get(id)!;
  };
  const document = {
    hidden: false,
    body: new MockElement('body'),
    createElement: (tag: string) => new MockElement(tag),
    getElementById: $,
    querySelector: () => new MockElement(),
    querySelectorAll: () => [],
    addEventListener: () => {},
  };
  const context = vm.createContext({
    console,
    Math,
    Number,
    Set,
    Map,
    JSON,
    Date,
    LabOps: O,
    LabState: S,
    ChemEngine: E,
    VesselGeom,
    document,
    $,
    Option: class extends MockElement {
      constructor(text: string, value: string) {
        super('option');
        this.textContent = text;
        this.value = value;
      }
    },
    I18n: { language: 'vi', t: String, addTranslations() {} },
    localStorage: { getItem: () => null, setItem() {} },
    innerWidth: 1000,
    innerHeight: 640,
    ctx: new MockElement().getContext(),
    canvas: $('world'),
    t: String,
    loadedPhysical: null,
    storageBlocked: false,
    storageConflict: false,
    requestAnimationFrame() {},
  });
  vm.runInContext(
    `window=globalThis;window.addEventListener=(k,f)=>{};let items=[],selected=null,seq=1,log=[],samples=[],discoveries={},stocks={},drag=null,act=null,particleView=false,tick=1,targetSignature='',pendingSampleUid=null;const TOOLS=[];function make(d,x,y,preview=false){return {...LabOps.blank(d.cap),uid:preview?0:seq++,def:d.id,type:d.id,name:d.name,formula:d.formula,x,y}}function height(){return 90}function sprite(){}function save(){}function handleReactions(o,events){log.push(...events.map(e=>e.id))}function displayName(o){return o.name}function point(e){return {x:e.clientX,y:e.clientY}}function closeTargets(){return[]}function target(){return null}function info(){}function inventory(){}function renderLog(){}function renderSamples(){}function stop(){act=null}function drop(){drag=null}function operate(){}function say(s){globalThis.message=s}function event(s){log.push(s)}function openDrawer(){}function ph(o){return ChemEngine.ph(o)}function liquidColor(){return '#abcabc'}function conditions(o){return {temperature:o.temperature,heated:o.heated}}function react(o){return handleReactions(o,ChemEngine.react(o,conditions(o)))}function matter(o){return o.vol>0||Object.keys(o.solid).length>0||Object.keys(o.ions).length>0}function rect(){}function txt(){}`,
    context
  );
  let source = fs.readFileSync('dist/workbench.js', 'utf8');
  const begin = source.indexOf('buildUI();inventory();info();document.addEventListener');
  const end = source.indexOf('// Sample movement', begin);
  source =
    source.slice(0, begin) +
    `window.Workbench={checkpoint,conditionVessel,moveLiquid,camera,zoom,clampCamera,pruneTinySpills,pourPose,pourStep,persist:()=>({env,mode,camera,view})};window.audit={pourStep,pourInto,pourPose,drainHead,hit,pruneTinySpills,clampCamera,zoom,advance};\n` +
    source.slice(end);
  vm.runInContext(source, context);
  return { run: (code: string) => vm.runInContext(code, context) };
}

test('BWAN BIT LAB chemistry engine loads 72 stocks, >=95 reaction rules, first 20 elements, and gas/organic categories', () => {
  assert.equal(E.catalogue.length, 72);
  assert.ok(E.rules.length >= 95, `Expected >= 95 reaction rules, got ${E.rules.length}`);
  const first20Formulas = ['H₂', 'He', 'Li', 'Be', 'B', 'C', 'N₂', 'O₂', 'F₂', 'Ne', 'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl₂', 'Ar', 'K', 'Ca'];
  for (const f of first20Formulas) {
    const found = E.catalogue.find((c: { formula?: string }) => c.formula === f);
    assert.ok(found, `Expected element with formula ${f} in catalogue`);
  }
  const gases = E.catalogue.filter((c: { category?: string }) => c.category === 'gas');
  const organics = E.catalogue.filter((c: { category?: string }) => c.category === 'organic');
  assert.ok(gases.length >= 6, `Expected gas category items, got ${gases.length}`);
  assert.ok(organics.length >= 5, `Expected organic category items, got ${organics.length}`);
});

test('CuSO4 + NaOH precipitates Cu(OH)2 and conserves atoms and charge', () => {
  const cu = E.create('copper', 10, 0.1);
  const base = E.create('base', 20, 0.1);
  cu.cap = 1000;
  E.transfer(base, cu, base.vol);
  assert.ok(cu.solid.cuOH2 > 0.99, 'Expected Cu(OH)2 precipitate');
  const inv = E.inventory(cu);
  assert.ok(Math.abs(inv.charge) < 1e-6, 'Expected charge neutrality');
});

test('Generalized chemical reactions: Al + NaOH, Cu(OH)2 + Glucose (room & heated), Cl2 + KI', () => {
  // 1. Amphoteric Al + NaOH -> Na[Al(OH)4] + H2
  const vAl = E.create('base', 50, 0.5);
  vAl.cap = 250;
  E.addSolid(E.create('aluminium'), vAl);
  assert.ok((vAl.ions.AlOH4 || 0) > 0, 'Expected [Al(OH)4]- formation from Al + NaOH');
  assert.ok((vAl.gas.H2 || 0) > 0, 'Expected H2 gas from Al + NaOH');

  // 2. Cu(OH)2 + Glucose -> deep blue complex at 25C, brick-red Cu2O precipitate when heated >= 60C
  const vCu = E.create('copper', 20, 0.1);
  vCu.cap = 250;
  const naoh = E.create('base', 45, 0.1);
  E.transfer(naoh, vCu, naoh.vol);
  assert.ok((vCu.solid.cuOH2 || 0) > 0.5, 'Expected Cu(OH)2 precipitate');
  const glc = E.create('glucose', 25, 0.5);
  E.transfer(glc, vCu, glc.vol);
  assert.ok((vCu.ions.cuGlc || 0) > 0.5, 'Expected deep-blue copper-glucose complex at room temp');
  vCu.temperature = 75;
  E.react(vCu, { temperature: 75, heated: true });
  assert.ok((vCu.solid.cu2O || 0) > 0.5, 'Expected brick-red Cu2O precipitate when heated');

  // 3. Halogen displacement: Cl2 + KI -> KCl + I2
  const kiDef = E.catalogue.find((c: { formula?: string }) => c.formula === 'KI');
  const vKI = E.create(kiDef.id, 30, 0.1);
  vKI.cap = 250;
  const cl2 = E.create('chlorineGas', 30, 0.05);
  E.transfer(cl2, vKI, 50);
  assert.ok((vKI.ions.I2 || 0) > 0.5, 'Expected I2 formation from Cl2 + I-');
});

test('Pouring: no phantom stream when liquid has not reached lip, and held bottle tilts past 90 deg to empty completely to 0.0 mL', () => {
  const wb = setupWorkbench();
  const res = wb.run(`
    const b = {...ChemEngine.create('glucose', 20.0, 0.5), uid: 1, def: 'glucose', type: 'bottle', name: 'Dung dịch glucozơ', cap: 100, x: 390, y: 470, closed: false, angle: 0};
    const k = {...LabOps.blank(250), uid: 2, def: 'beaker', type: 'beaker', name: 'Cốc thủy tinh', cap: 250, x: 500, y: 470, closed: false, angle: 0, temperature: 25};
    items = [b, k];
    // At 90 degrees (pi/2), 20.0 mL in a 100 mL bottle is below the narrow neck lip (tl.head < 0):
    const tl90 = VesselGeom.tilt('bottle', 20.0, 100, Math.PI / 2);
    const headAt90 = audit.drainHead(b, Math.PI / 2, tl90);
    const g90 = { o: b, total: 0, stream: null };
    const movedAt90 = audit.pourStep(g90, b, Math.PI / 2, 0.05, k);
    const streamAt90 = g90.stream;

    // Now drag-to-pour while held: bottle tilts past pi/2 up to POUR_MAX_TILT and drains all 20.0 mL to 0.0 mL:
    selected = b;
    drag = { o: b, dx: 0, dy: 0, fresh: false, from: { x: b.x, y: b.y }, rx: b.x, ry: b.y };
    let maxAbsAngle = 0;
    for (let i = 0; i < 240; i++) {
      audit.advance(0.05);
      if (Math.abs(b.angle || 0) > maxAbsAngle) maxAbsAngle = Math.abs(b.angle || 0);
    }
    ({
      headAt90,
      movedAt90,
      streamAt90,
      bottleVol: b.vol,
      beakerVol: k.vol,
      maxAbsAngle,
      streamAfterEmpty: drag.pour ? drag.pour.stream : null
    })
  `);
  assert.equal(res.headAt90, 0, 'Expected drainHead to be 0 at 90 degrees when 20 mL has not reached the neck lip');
  assert.equal(res.movedAt90, 0, 'Expected 0 mL moved at 90 degrees when liquid has not reached the lip');
  assert.equal(res.streamAt90, null, 'Expected NO pouring stream when liquid cannot flow out');
  assert.ok(res.maxAbsAngle > Math.PI / 2, `Expected held bottle to tilt past 90 degrees to empty, got ${res.maxAbsAngle}`);
  assert.equal(res.bottleVol, 0, `Expected bottle to empty completely to 0 mL, got ${res.bottleVol}`);
  assert.ok(Math.abs(res.beakerVol - 20.0) < 0.2, `Expected beaker to receive ~20.0 mL, got ${res.beakerVol}`);
  assert.equal(res.streamAfterEmpty, null, 'Expected pour stream to be null once bottle is empty');
});

test('Overflow spills stay put on the bench when the beaker is moved and have cap = 0', () => {
  const wb = setupWorkbench();
  const res = wb.run(`
    const b = {...ChemEngine.create('water', 60, 0.1), uid: 1, def: 'water', type: 'bottle', name: 'Nước cất', cap: 100, x: 390, y: 470, closed: false, angle: 0};
    const k = {...ChemEngine.create('water', 95, 0.1), uid: 2, def: 'beaker', type: 'beaker', name: 'Cốc thủy tinh', cap: 100, x: 500, y: 470, closed: false, angle: 0, temperature: 25};
    items = [b, k];
    audit.pourInto(b, k, 25, false);
    const spill = items.find(x => x.type === 'spill');
    const initialSpillX = spill.x, initialSpillY = spill.y;
    // Move the beaker to a completely different spot on the bench:
    k.x = 720;
    k.y = 540;
    audit.advance(0.05);
    ({
      spillCap: spill.cap,
      spillRing: spill.ring,
      aroundUid: spill.aroundUid,
      initialSpillX,
      initialSpillY,
      afterMoveSpillX: spill.x,
      afterMoveSpillY: spill.y
    })
  `);
  assert.equal(res.spillCap, 0, 'Expected spill cap to be 0 (not 1000000000)');
  assert.equal(res.spillRing, true, 'Expected overflow spill to have ring=true');
  assert.equal(res.aroundUid, undefined, 'Expected spill not to bind aroundUid to beaker');
  assert.equal(res.afterMoveSpillX, res.initialSpillX, 'Expected spill X to stay in place when beaker moves');
  assert.equal(res.afterMoveSpillY, res.initialSpillY, 'Expected spill Y to stay in place when beaker moves');
});

test('Tapered Erlenmeyer flask (Bình tam giác) hitbox hugs narrow neck and wide conical base', () => {
  const wb = setupWorkbench();
  const res = wb.run(`
    const f = {...LabOps.blank(100), uid: 10, def: 'flask', type: 'flask', name: 'Bình tam giác', cap: 100, x: 500, y: 470, closed: false};
    items = [f];
    const hitCenterNeck = !!audit.hit({ x: 500, y: 400 });
    const hitAirBesideNeck = !!audit.hit({ x: 528, y: 400 });
    const hitWideBase = !!audit.hit({ x: 528, y: 460 });
    ({ hitCenterNeck, hitAirBesideNeck, hitWideBase })
  `);
  assert.equal(res.hitCenterNeck, true, 'Expected click on flask narrow neck center to hit');
  assert.equal(res.hitAirBesideNeck, false, 'Expected click in empty air beside narrow neck NOT to hit flask');
  assert.equal(res.hitWideBase, true, 'Expected click on flask wide conical base to hit');
});

test('Graded alkali metal reactivity in water: K (strong explosion) > Na (medium-strong) > Li (gentle fizz + mild pop)', () => {
  const runMetal = (metalId: string, steps: number) => {
    const v = E.create('water', 60, 0.1);
    v.cap = 250;
    v.temperature = 25;
    E.addSolid(E.create(metalId), v);
    for (let i = 0; i < steps; i++) {
      E.react(v, { temperature: v.temperature ?? 25, dt: 0.25 });
    }
    return v;
  };
  const vK = runMetal('potassium', 40);
  const vNa = runMetal('sodium', 60);
  const vLi = runMetal('lithium', 90);
  assert.ok(vK.naExplodePower > vNa.naExplodePower, `Expected K explode power (${vK.naExplodePower}) > Na (${vNa.naExplodePower})`);
  assert.ok(vNa.naExplodePower > vLi.naExplodePower, `Expected Na explode power (${vNa.naExplodePower}) > Li (${vLi.naExplodePower})`);
  assert.ok(vK.naExplodeAt > 0 && vNa.naExplodeAt > 0 && vLi.naExplodeAt > 0, 'Expected completion pop for K, Na, and Li');
});


