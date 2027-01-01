"""Input, menu, saving and respawn checks against the packaged HTML."""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

document = Path('build/index.html').read_text()
errors = []


def start(browser, touch=False):
    page = browser.new_page(viewport={'width': 844, 'height': 390} if touch else
                            {'width': 1280, 'height': 720}, has_touch=touch, is_mobile=touch)
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Use a private, in-memory route so no web server is required.
    page.route('**/*', lambda route: route.fulfill(content_type='text/html', body=document))
    page.goto('http://bellwild.test/')
    page.wait_for_function("typeof w !== 'undefined' && w.hp === 100 && controls.length>0")
    return page


def button(page, name):
    page.wait_for_function("name => controls.some(o=>o.id===name)", arg=name)
    return page.evaluate("""name=>{
        const b=controls.find(o=>o.id===name), rect=screenCanvas.getBoundingClientRect();
        return [rect.x+b.x*scale,rect.y+b.y*scale]
    }""", name)


with sync_playwright() as runner:
    browser = runner.chromium.launch(executable_path=shutil.which('chromium'))
    page = start(browser)
    # In the ready stance, the hand and tip are centred ahead of the visor.
    assert page.evaluate('''() => Array.from({length:8},(_,i) => {
        const {hand,tip,shoulder}=swordPose({...w,face:Math.PI*i/4},0,0)
        return hand[0]>10 && shoulder[1]>5 && Math.abs(hand[1])<1 &&
               Math.abs(tip[1])<1 && tip[0]>hand[0] && tip[2]>36
    }).every(Boolean)''')
    # Each boot stays on the ground as the runner moves past it, including
    # when strafing. The other boot is airborne halfway through the stance.
    assert page.evaluate('''() => [0,PI/2,PI,-PI/2].every(face => {
        const step=(stride,side=1)=>runStep({stride,face,runX:1,runY:0,moving:1},side)
        const a=step(0), b=step(contactArc), c=step(TAU-1e-6)
        return a[2]===0 && b[2]===0 && step(contactArc/2,-1)[2]>6 &&
               hypot(...sub(a,c))<.001 && hypot(...sub(a,step(PI,-1)))<.001 &&
               abs((a[0]-b[0])*cos(face)-(a[1]-b[1])*sin(face)-contactArc/.111)<.001
    })''')
    # Exercise the actual Blood stride and audio trigger at two speeds.
    assert page.evaluate('''() => {
        const original=sound
        let steps=0
        sound=id=>{if(id==='step')steps++}
        try {
            for (const guard of [false,true]) {
                begin({camp:1}); held.guard=guard; keys.add('KeyW'); steps=0
                for(let i=0;i<120;i++)tick(1/120)
                if(steps!==floor(w.stride/PI) || steps<1)return false
            }
            return true
        } finally {sound=original; begin()}
    }''')
    # Count actual sample starts, independently of the synth for missed swings.
    page.evaluate('''() => {
        window.impactStarts=0;
        const original=AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start=function(...args){
            if(impactBuffer && this.buffer===impactBuffer)window.impactStarts++;
            return original.apply(this,args)
        }
    }''')
    page.keyboard.press('j')
    page.wait_for_function('!!impactBuffer && !!musicBuffer && !w.lock')
    assert page.evaluate('impactStarts===0 && !musicSource && !w.boss')
    page.keyboard.down('d')
    page.wait_for_function('w.x > arenas[0][0]-115')
    page.keyboard.up('d')
    page.wait_for_function('musicSource?.source.loop && musicSource.source.buffer===musicBuffer')
    page.keyboard.down('j')
    page.wait_for_function('w.bhp<w.bmax')
    page.keyboard.up('j')
    assert page.evaluate('impactStarts>0')
    page.keyboard.press('v')
    assert page.evaluate('muted && !musicSource && master.gain.value===0')
    page.keyboard.press('v')
    assert page.evaluate('!muted && !!musicSource')
    page.keyboard.press('m')
    page.wait_for_function("scene==='map' && controls.some(i=>i.id==='back')")
    page.mouse.click(*button(page, 'powers'))
    page.wait_for_function("scene==='powers'")
    page.keyboard.press('Escape')
    page.wait_for_function("scene==='map'")
    assert page.evaluate('!musicSource')
    now = page.evaluate('w.clock')
    page.wait_for_timeout(90)
    assert page.evaluate('w.clock') == now
    page.keyboard.press('Escape')
    page.keyboard.press('Escape')
    page.wait_for_function("scene==='pause' && controls.some(i=>i.id==='resume')")
    page.keyboard.press('Escape')
    assert page.evaluate('!!musicSource')
    page.evaluate("() => {for(let i=0;i<6500 && scene==='play';i++)tick(1/120)}")
    assert page.evaluate("scene==='dead' && !musicSource")
    page.keyboard.press('Enter')
    assert page.evaluate('w.hp===100 && w.boss===0 && w.camp===1')
    page.keyboard.press('e')
    page.wait_for_function("!!localStorage.getItem(saveKey)")
    page.reload()
    page.wait_for_function("w.hp===100 && w.boss===0")
    page.keyboard.press('f')
    page.wait_for_function('w.flurry>0')
    page.keyboard.press('Shift')
    page.wait_for_function('w.dashCD>0 && !w.roll && !w.flurry && !w.swing')
    page.wait_for_function('w.lock===0')
    page.keyboard.press('Space')
    page.wait_for_function('w.roll>0')
    page.wait_for_function('w.lock===0')
    page.mouse.click(330, 310)
    page.wait_for_function('w.swing>0 && !w.rapid')
    page.keyboard.press('v')
    assert page.evaluate('muted')
    # A completed save from the three-boss edition still has two encounters.
    page.evaluate("localStorage.setItem(saveKey,JSON.stringify({camp:3,wins:7,relics:7}))")
    page.reload()
    page.wait_for_function('w.wins===7 && w.maxhp===145 && w.camp===3 && !w.end')
    page.evaluate('''() => {
       for (let i of [3,4,5,6,7]){
         begin({wins:7,relics:7,camp:i+1});
         worldMem[0]=arenas[i][0]-130;worldMem[1]=arenas[i][1]+34;
         for(let j=0;j<840;j++){tick(1/120);if(j%24===0){camera(1);draw()}}
         if(w.boss!==i+1 || !w.turn)throw Error('missing encounter')
       }
    }''')
    # A completed five-warden save opens up the southern regions. Check
    # both the old site storage keys and the new upper three bits.
    for wins, relics, camp in [(31,31,5),(127,63,7),(255,255,8)]:
        page.evaluate("save=>localStorage.setItem(saveKey,JSON.stringify(save))",
                      dict(wins=wins, relics=relics, camp=camp))
        page.reload()
        page.wait_for_function("typeof w!=='undefined' && w.hp>0 && controls.length>0")
        assert page.evaluate("[w.wins,w.relics,w.camp,w.end]") == [wins,relics,camp,0]
    page.evaluate("""() => {
        for(const kind of [1,2]){
            begin({wins:31,camp:1});
            const a=patrols.find(p=>p[4]===kind);
            worldMem[0]=a[0]-39;worldMem[1]=a[1];
            tick(1/120);camera(1);draw();
            if(!w.trailTarget||w.boss)throw Error('missing patrol');
            held.attack=true;
            for(let n=0;n<250&&!w.trailKill;n++)tick(1/120);
            if(!w.trailKill||w.wins!==31)throw Error('patrol defeat')
        }
    }""")
    page.close()
    phone = start(browser, True)
    phone.touchscreen.tap(*button(phone, 'multi'))
    phone.wait_for_function('w.rushCD>0 && w.flurry>0')
    phone.touchscreen.tap(*button(phone, 'dash'))
    phone.wait_for_function('w.dashCD>0 && !w.roll && !w.flurry')
    phone.wait_for_function('w.lock===0')
    phone.touchscreen.tap(*button(phone, 'attack'))
    phone.wait_for_function('w.swing>0 && !w.rapid')
    phone.set_viewport_size({'width': 390, 'height': 844})
    phone.wait_for_function('H>W')
    phone.touchscreen.tap(*button(phone, 'roll'))
    phone.wait_for_function('w.roll>0')
    phone.touchscreen.tap(*button(phone, 'pause'))
    phone.wait_for_function("scene==='pause'")
    phone.close()
    browser.close()
assert not errors, errors
print('Packaged HTML passed desktop and touch checks.')
