# Bellwild · The Three Wardens

अपलोड किए गए गेमप्ले के आधार पर बनाया गया छोटा ओपन-वर्ल्ड एक्शन गेम। तीनों इलाक़े रास्तों से जुड़े हैं। आप किसी भी क्रम में बॉस से लड़ सकते हैं। सबसे पहले लाल केकड़े के सामने खड़े हैं। आपके हिलने या वार करने पर लड़ाई शुरू होती है।

## कैसे खेलें

पैकेज में दी गई `Bellwild.html` अपने ब्राउज़र में खोलें। खेल चलाने के लिए Blood या इंटरनेट की ज़रूरत नहीं है। मोबाइल पर फ़ोन आड़ा रखकर खेलने से वीडियो जैसा चौड़ा दृश्य मिलता है। बाईं तरफ़ उँगली खिसकाकर चलें और दाईं तरफ़ तलवार, ढाल, रोल और दवा के बटन दबाएँ।

| काम | बटन |
| --- | --- |
| चलना | W A S D या तीर |
| तलवार के तीन वार | J या बायाँ माउस बटन दबाए रखें |
| ढाल और पैरी | K या दायाँ माउस बटन |
| रोल | दिशा के साथ Space या Shift |
| दवा | Q |
| अलाव या वेदी | पास जाकर E |
| नक्शा | M |
| आवाज़ | V |
| पॉज़, मदद या नया गेम | Esc या P |

जब लाल घेरा दिखे तो बाहर निकलें, रोल करें या वार लगने से ठीक पहले ढाल उठाएँ। बॉस की नारंगी पट्टी के नीचे की पतली पट्टी भरने पर कुछ देर के लिए उसके बचाव में खुला मौका मिलता है। **NOW!** दिखे तो पास जाकर कॉम्बो मारें।

- **Sunbell Hollow** में The Bell Hermit पंजे उठाता है, घंटी में छिपता है और छलाँग लगाता है।
- **Amberwood** में The Briar King सींगों से टक्कर मारता है और चारों तरफ़ काँटे फेंकता है।
- **Moonfen** में The Moonweaver उड़कर हमला करता है और चमकते गोले छोड़ता है।

लड़ाई छोड़ने के लिए मैदान से दूर जाएँ। अगली बार उस बॉस की सेहत पूरी होगी। नक्शे पर लाल हीरा बॉस का, आग आराम की जगह का और सुनहरा हीरा वेदी का निशान है। हर वेदी से 15 अतिरिक्त HP और हर वार पर 2 अतिरिक्त ताक़त मिलती है।

अलाव पर आराम करने, आशीर्वाद लेने या बॉस को हराने पर प्रगति उसी ब्राउज़र की लोकल स्टोरेज में रहती है। सेव में आख़िरी अलाव, जीते हुए बॉस और मिले हुए आशीर्वाद आते हैं। जारी लड़ाई का हाल सेव नहीं होता। निजी ब्राउज़िंग, लोकल फ़ाइलों पर लगी पाबंदियाँ या गेम का पता बदलने से सेव उपलब्ध नहीं भी हो सकता है।

## Project and build

The angle, camp, knight, shell and sword choreography were reconstructed from the uploaded gameplay. Geometry, terrain, animations and synthesized audio are authored in this project. The additional encounters are new designs. The game has no video playback, external assets or runtime network requests.

- `src/bellwild.blood` owns the 120 Hz simulation, encounters, damage, stagger, collision, projectiles, checkpoints and progression.
- `web/models.js` projects articulated 3D meshes into a software depth buffer with a second ground shadow projection. `web/world.js` draws the landscape and props. `web/atlas.json` holds the precomputed terrain, scenery locations and collision circles.
- `web/game.js`, `web/ui.js` and `web/audio.js` handle browser input, rendering, persistence, menus and Web Audio.
- `build.py` embeds the compiled Blood WebAssembly module and all assets into a single HTML document.

Use [Blood](https://blood-lang.org/) 0.0.28, Clang and LLD 19, and Python 3. The standard build uses the included terrain atlas.

```sh
blood load .
blood check
blood lint
python3 build.py
python3 -m http.server 3000 --directory build
```

Visit [localhost](http://127.0.0.1:3000/). Use `python3 build.py --bake` after changing terrain generation. It uses Chromium and Python Playwright. For an unbaked development build, run `python3 build.py --live`. The `--web-only` flag reuses an already built `build/game.wasm`.

### Verification

Run `node tests/play.mjs` after building to exercise the compiled simulation. The tests place the knight at each arena entrance, feed movement and combat inputs, and check all three wins and the ending. Run `python3 tests/browser.py` with Playwright and Chromium to exercise the single-file page with desktop and emulated mobile input.
