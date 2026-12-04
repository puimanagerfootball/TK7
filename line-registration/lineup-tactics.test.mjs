import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../js/lineup-tactics.js', import.meta.url), 'utf8');

class Node {
    constructor() {
        this.handlers = new Map();
        this.style = {};
        this.dataset = {};
        this.children = [];
        this.attributes = {};
        this.value = '';
        this.textContent = '';
        this.classList = { add() {}, toggle() {} };
    }
    addEventListener(type, handler, { signal } = {}) {
        const handlers = this.handlers.get(type) || new Set();
        handlers.add(handler);
        this.handlers.set(type, handlers);
        signal?.addEventListener('abort', () => handlers.delete(handler), { once: true });
    }
    fire(type, payload = {}) {
        const event = { type, target: this, preventDefault() {}, stopImmediatePropagation() {}, ...payload };
        return Promise.all([...(this.handlers.get(type) || [])].map(handler => handler(event)));
    }
    setAttribute(key, value) { this.attributes[key] = value; }
    append(node) { this.children.push(node); }
    replaceChildren(...nodes) { this.children = nodes; }
    remove() {}
    closest(selector) { return (selector === '.pitch-slot' && this.dataset.slotId || selector === '[data-duration]' && this.dataset.duration) ? this : null; }
    matches() { return false; }
}

function harness({ reduced = false, durationPicker = false } = {}) {
    const ids = ['lineup-tools', 'lineup-runner', 'lineup-play', 'lineup-clear-route',
        'lineup-reset-points', 'lineup-duration', 'lineup-tactic-hint',
        'lineup-selected-route', 'lineup-selected-label'];
    const nodes = Object.fromEntries(ids.map(id => [id, new Node()]));
    nodes['lineup-duration'].value = '4000';
    const timers = new Map();
    const document = new Node();
    document.querySelector=()=>null;
    document.getElementById = id => nodes[id];
    document.createElement = document.createElementNS = () => new Node();
    if(durationPicker){
        for(const id of ['lineup-duration-trigger','lineup-duration-menu','lineup-duration-value'])nodes[id]=new Node();
        const menu=nodes['lineup-duration-menu'],trigger=nodes['lineup-duration-trigger'];
        menu.options=['2000','4000','6000'].map(value=>{const option=new Node();option.dataset.duration=value;option.focus=()=>document.activeElement=option;return option;});
        menu.querySelectorAll=()=>menu.options;
        menu.showPopover=()=>{menu.open=true;menu.fire('toggle',{newState:'open'});};
        menu.hidePopover=()=>{menu.open=false;menu.fire('toggle',{newState:'closed'});};
        menu.matches=()=>menu.open;
        menu.contains=node=>menu.options.includes(node);
        menu.getBoundingClientRect=()=>({height:150});
        trigger.getBoundingClientRect=()=>({left:250,right:326,top:100,bottom:144});
        trigger.focus=()=>document.activeElement=trigger;
    }
    const context = { document, AbortController, structuredClone, Date, innerWidth:390,innerHeight:844,
        setTimeout: fn => { const id = Symbol(); timers.set(id, fn); return id; },
        clearTimeout: id => timers.delete(id),
        window: { matchMedia: () => ({ matches: reduced }) } };
    vm.createContext(context);
    vm.runInContext(source, context);
    const pitch = new Node();
    const slots = ['a', 'b'].map((id, i) => {
        const slot = new Node();
        slot.dataset.slotId = id;
        slot.textContent = 'Player ' + id;
        slot.style = { left: (30 + i * 40) + '%', top: '50%' };
        slot.click = () => { slot.edits = (slot.edits || 0) + 1; };
        return slot;
    });
    pitch.querySelectorAll = () => slots;
    pitch.contains = slot => slots.includes(slot);
    pitch.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 });
    pitch.setPointerCapture = () => {};
    pitch.hasPointerCapture = () => false;
    context.TK7Tactics.mount(pitch, 'green:2-3-1');
    return { editor: context.TK7Tactics, nodes, pitch, slots, hold: () => [...timers.values()][0]?.(), timers };
}

test('duration menu selects and highlights the chosen time and locks during playback',async()=>{
    const h=harness({reduced:true,durationPicker:true});
    const trigger=h.nodes['lineup-duration-trigger'],menu=h.nodes['lineup-duration-menu'];
    await trigger.fire('click');
    assert.equal(menu.open,true);
    assert.equal(menu.style.width,'144px');
    assert.equal(menu.options[1].attributes['aria-pressed'],'true');
    await menu.fire('click',{target:menu.options[0]});
    assert.equal(menu.open,false);
    assert.equal(h.nodes['lineup-duration'].value,'2000');
    assert.equal(h.nodes['lineup-duration-value'].textContent,'2s');
    assert.equal(menu.options[0].attributes['aria-pressed'],'true');
    assert.equal(menu.options[1].attributes['aria-pressed'],'false');
    await routeTo(h,0,70,50);
    await h.nodes['lineup-play'].fire('click');
    assert.equal(trigger.disabled,true);
    h.editor.stop();
    assert.equal(trigger.disabled,false);
});

async function routeTo(h, index, x, y) {
    h.nodes['lineup-runner'].value = h.slots[index].dataset.slotId;
    await h.nodes['lineup-runner'].fire('change');
    const pointer = { target: h.slots[index], button: 0, isPrimary: true, pointerId: 1,
        clientX: parseFloat(h.slots[index].style.left), clientY: 50 };
    await h.pitch.fire('pointerdown', pointer);
    await h.pitch.fire('pointermove', { ...pointer, clientX: x, clientY: y });
    await h.pitch.fire('pointerup', { ...pointer, clientX: x, clientY: y });
}

test('holding then dragging moves the player and preserves the grab offset', async()=>{
    const h=harness();
    const pointer={target:h.slots[0],button:0,isPrimary:true,pointerId:1,clientX:35,clientY:55};
    await h.pitch.fire('pointerdown',pointer);
    h.hold();
    await h.pitch.fire('pointermove',{...pointer,clientX:55,clientY:65});
    assert.equal(h.slots[0].style.left,'50%');
    assert.equal(h.slots[0].style.top,'60%');
    await h.pitch.fire('pointerup',{...pointer,clientX:55,clientY:65});
    assert.equal(h.nodes['lineup-play'].disabled,true);
});

test('immediate dragging records a route and keeps it visible when selection changes',async()=>{
    const h=harness();
    const pointer={target:h.slots[1],button:0,isPrimary:true,pointerId:1,clientX:70,clientY:50};
    await h.pitch.fire('pointerdown',pointer);
    await h.pitch.fire('pointermove',{...pointer,clientX:45,clientY:25});
    await h.pitch.fire('pointerup',{...pointer,clientX:45,clientY:25});
    assert.equal(h.slots[1].style.left,'70%');
    assert.equal(h.nodes['lineup-play'].disabled,false);
    assert.equal(h.pitch.children[0].children.length,1);
    h.nodes['lineup-runner'].value='a';
    await h.nodes['lineup-runner'].fire('change');
    assert.equal(h.pitch.children[0].children.length,1);
});

test('dragging clamps a player inside the pitch and a cancelled drag restores the point', async () => {
    const h = harness();
    const pointer = { target: h.slots[0], button: 0, isPrimary: true, pointerId: 1, clientX: 30, clientY: 50 };
    await h.pitch.fire('pointerdown', pointer);
    h.hold();
    await h.pitch.fire('pointermove', { ...pointer, clientX: -10, clientY: 120 });
    assert.equal(h.slots[0].style.left, '12%');
    assert.equal(h.slots[0].style.top, '92%');
    await h.pitch.fire('pointercancel', pointer);
    assert.equal(h.slots[0].style.left, '30%');
    assert.equal(h.slots[0].style.top, '50%');
});

test('two players animate their selected routes together and stop restores their starts', async () => {
    const h = harness();
    await routeTo(h, 0, 70, 50);
    await routeTo(h, 1, 30, 50);
    assert.equal(h.slots[0].style.left, '30%');
    const calls = [], finished = [];
    for (const slot of h.slots) {
        slot.animate = (frames, options) => {
            let resolve;
            const promise = new Promise(r => { resolve = r; });
            finished.push(resolve);
            calls.push({ frames, options });
            return { finished: promise, cancel() { resolve(); } };
        };
    }
    const playing = h.nodes['lineup-play'].fire('click');
    assert.equal(calls.length, 2);
    assert.equal(h.pitch.children[0].children.length,0);
    assert.equal(calls[0].frames[1].transform, 'translate(-50%,-50%) translate(40px,0px)');
    assert.equal(calls[1].frames[1].transform, 'translate(-50%,-50%) translate(-40px,0px)');
    assert.equal(calls[0].options.duration, 4000);
    h.editor.stop();
    await playing;
    assert.equal(h.slots[0].style.left, '30%');
    assert.equal(h.slots[1].style.left, '70%');
    assert.equal(h.pitch.children[0].children.length,2);
    assert.equal(h.nodes['lineup-play'].attributes['aria-label'], 'เล่นแผน');
    assert.equal(h.nodes['lineup-play'].textContent, '▶');
});

test('clearing one selected route preserves the other player route and the player positions', async () => {
    const h = harness();
    await routeTo(h, 0, 70, 50);
    await routeTo(h, 1, 30, 50);
    h.nodes['lineup-runner'].value = 'a';
    await h.nodes['lineup-runner'].fire('change');
    assert.equal(h.nodes['lineup-selected-route'].hidden, false);
    assert.match(h.nodes['lineup-selected-label'].textContent, /Player a/);
    await h.nodes['lineup-clear-route'].fire('click');
    assert.equal(h.nodes['lineup-selected-route'].hidden, true);
    assert.equal(h.nodes['lineup-play'].disabled, false);
    assert.equal(h.slots[0].style.left, '30%');
    assert.equal(h.slots[1].style.left, '70%');
    h.nodes['lineup-runner'].value = 'b';
    await h.nodes['lineup-runner'].fire('change');
    assert.equal(h.nodes['lineup-selected-route'].hidden, false);
    assert.equal(h.nodes['lineup-clear-route'].disabled, false);
});

test('a route uses the original pitch bounds even when surrounding controls change its offset', async () => {
    const h = harness();
    h.nodes['lineup-runner'].value = 'a';
    await h.nodes['lineup-runner'].fire('change');
    const pointer = { target: h.slots[0], button: 0, isPrimary: true,
        pointerId: 1, clientX: 30, clientY: 50 };
    await h.pitch.fire('pointerdown', pointer);
    h.pitch.getBoundingClientRect = () => ({ left: 0, top: 40, width: 100, height: 100 });
    await h.pitch.fire('pointermove', { ...pointer, clientX: 70, clientY: 30 });
    const path = h.pitch.children[0].children[0];
    assert.equal(path.attributes.points, '30,50 70,30');
    await h.pitch.fire('pointerup', { ...pointer, clientX: 70, clientY: 30 });
    assert.equal(h.slots[0].style.left, '30%');
});

test('reduced motion shows the end point and drafts remain separate by team', async () => {
    const h = harness({ reduced: true });
    await routeTo(h, 0, 60, 35);
    await h.nodes['lineup-play'].fire('click');
    assert.equal(h.slots[0].style.left, '60%');
    h.editor.stop();
    h.editor.mount(h.pitch, 'blue:2-3-1');
    assert.equal(h.nodes['lineup-play'].disabled, true);
    h.editor.mount(h.pitch, 'green:2-3-1');
    assert.equal(h.nodes['lineup-play'].disabled, false);
});

test('one click selects and a second click edits for touch and captured mouse pointers', async () => {
 for (const pointerType of ['touch', 'mouse']) {
    const h = harness();
    const pointer = { target: h.slots[0], button: 0, isPrimary: true, pointerId: 1,
        pointerType, clientX: 30, clientY: 50 };
    await h.pitch.fire('pointerdown', pointer);
    await h.pitch.fire('pointerup', pointer);
    assert.equal(h.nodes['lineup-runner'].value, 'a');
    assert.equal(h.slots[0].edits, undefined);
    await h.pitch.fire('pointerdown', pointer);
    await h.pitch.fire('pointerup', pointer);
    assert.equal(h.slots[0].edits, 1);
    assert.equal(h.timers.size, 0);
 }
});

test('formation follows horizontal player lines and excludes the goalkeeper',()=>{
 const h=harness();const points={GK:{x:50,y:90},LB:{x:28,y:70},RB:{x:72,y:70},LM:{x:22,y:48},CM:{x:50,y:50},RM:{x:78,y:48},ST:{x:50,y:22}};
 assert.equal(h.editor.formationFor(points),'2-3-1');points.CM.y=70;assert.equal(h.editor.formationFor(points),'3-2-1');points.GK.y=30;assert.equal(h.editor.formationFor(points),'3-2-1');points.LM.y=22;points.RM.y=22;assert.equal(h.editor.formationFor(points),'3-3');
});
